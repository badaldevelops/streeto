"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { PushNotifications, type ActionPerformed, type PushNotificationSchema } from "@capacitor/push-notifications";

// Android keeps channel importance and presentation settings once created.
// Use a new id so existing installs receive the high-importance heads-up channel.
const legacyOrderChannelId = "qtoo_order_alerts_v2";
const customerRingChannelId = "qtoo_customer_ring_v3";
const legacyOrderSound = "qtoo_order_bell.mp3";
const customerRingSound = "qtoo_customer_order_ring.mp3";
const soundVersion = Capacitor.isPluginAvailable("QtooOrderAudio") ? 3 : 2;
const orderChannelId = soundVersion >= 3 ? customerRingChannelId : legacyOrderChannelId;
const orderSound = soundVersion >= 3 ? customerRingSound : legacyOrderSound;

type DeviceSettingsPlugin = {
  openNotificationSettings(): Promise<void>;
  openBatterySettings(): Promise<void>;
};

const DeviceSettings = registerPlugin<DeviceSettingsPlugin>("QtooDeviceSettings");

type SetupState = "checking" | "needs_permission" | "registering" | "ready" | "blocked" | "error";

function notificationRoute(data: Record<string, unknown> | undefined) {
  const suppliedUrl = typeof data?.url === "string" ? data.url : "";
  if (suppliedUrl.startsWith("/business-admin/orders")) return suppliedUrl;
  const orderId = typeof data?.orderId === "string" ? data.orderId : "";
  return orderId
    ? `/business-admin/orders?orderId=${encodeURIComponent(orderId)}`
    : "/business-admin/orders";
}

function notificationId(orderId: string) {
  let hash = 0;
  for (let index = 0; index < orderId.length; index += 1) {
    hash = (Math.imul(hash, 31) + orderId.charCodeAt(index)) | 0;
  }
  return Math.abs(hash) || Math.floor(Date.now() % 2_000_000_000);
}

async function saveToken(token: string) {
  const response = await fetch("/api/business-admin/native-push-token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, soundVersion }),
  });
  const result = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error(result.error || "Unable to register this device for order alerts.");
}

async function createOrderChannel() {
  await PushNotifications.createChannel({
    id: orderChannelId,
    name: "New business orders",
    description: "Alerts for paid orders sent to your business.",
    importance: 5,
    sound: orderSound,
    visibility: 1,
    vibration: true,
    lights: true,
    lightColor: "#174b3a",
  });
}

export default function NativeBusinessPushNotifications() {
  const router = useRouter();
  const pathname = usePathname();
  const isNative = useSyncExternalStore(() => () => undefined, () => Capacitor.isNativePlatform(), () => false);
  const [isBusinessAdmin, setIsBusinessAdmin] = useState(false);
  const [state, setState] = useState<SetupState>("checking");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    const handles: Array<{ remove: () => Promise<void> }> = [];

    const goToOrder = (data: Record<string, unknown> | undefined) => {
      if (active) router.push(notificationRoute(data));
    };

    async function initialize() {
      try {
        handles.push(await PushNotifications.addListener("registration", async ({ value }) => {
          try {
            await saveToken(value);
            if (active) {
              setState("ready");
              setMessage("This device is registered for new order alerts.");
            }
          } catch (error) {
            if (active) {
              setState("error");
              setMessage(error instanceof Error ? error.message : "Unable to register this device for order alerts.");
            }
          }
        }));
        handles.push(await PushNotifications.addListener("registrationError", (error) => {
          if (!active) return;
          setState("error");
          setMessage(error.error || "Firebase could not register this device.");
        }));
        handles.push(await PushNotifications.addListener("pushNotificationReceived", async (notification: PushNotificationSchema) => {
          if (!active || !notification.data?.orderId) return;
          try {
            await LocalNotifications.schedule({
              notifications: [{
                id: notificationId(String(notification.data.orderId)),
                title: notification.title || "New Qtoo order",
                body: notification.body || "A new paid order is ready to review.",
                channelId: orderChannelId,
                sound: orderSound,
                extra: notification.data,
              }],
            });
          } catch (error) {
            console.error("Show foreground order notification failed:", error);
          }
        }));
        handles.push(await PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }: ActionPerformed) => {
          goToOrder(notification.data);
        }));
        handles.push(await LocalNotifications.addListener("localNotificationActionPerformed", ({ notification }) => {
          goToOrder(notification.extra as Record<string, unknown> | undefined);
        }));

        const meResponse = await fetch("/api/me", { cache: "no-store" });
        const me = await meResponse.json().catch(() => ({})) as { authenticated?: boolean; user?: { role?: string } };
        if (!active) return;
        if (!meResponse.ok || !me.authenticated || me.user?.role !== "BUSINESS_ADMIN") {
          setIsBusinessAdmin(false);
          setState("needs_permission");
          return;
        }
        setIsBusinessAdmin(true);

        const permission = await PushNotifications.checkPermissions();
        if (!active) return;
        if (permission.receive !== "granted") {
          setState(permission.receive === "denied" ? "blocked" : "needs_permission");
          return;
        }

        await createOrderChannel();
        if (active) setState("registering");
        await PushNotifications.register();
      } catch (error) {
        if (!active) return;
        console.error("Native business notification setup failed:", error);
        setState("error");
        setMessage(error instanceof Error ? error.message : "Unable to check this device's alert setup.");
      }
    }

    void initialize();
    return () => {
      active = false;
      void Promise.allSettled(handles.map((handle) => handle.remove()));
    };
  }, [pathname, router]);

  async function enableNotifications() {
    setMessage("");
    try {
      await createOrderChannel();
      const permission = await PushNotifications.requestPermissions();
      if (permission.receive !== "granted") {
        setState("blocked");
        setMessage("Allow notifications for Qtoo Business in Android settings to receive new order alerts.");
        return;
      }
      setState("registering");
      setMessage("Registering this device for order alerts…");
      await PushNotifications.register();
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Unable to enable Android order alerts.");
    }
  }

  if (!isNative || !isBusinessAdmin) return null;

  return (
    <section className="mx-auto mt-5 w-full max-w-7xl rounded-2xl border border-emerald-100 bg-emerald-50 p-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-[220px] flex-1">
          <h2 className="font-black text-emerald-950">Android new order alerts</h2>
          <p aria-live="polite" className="mt-1 text-sm leading-5 text-emerald-900">
            {message || (state === "ready"
              ? "This device can receive order notifications with the Qtoo bell sound."
              : state === "registering"
                ? "Registering this device for order alerts…"
                : "Enable notifications to receive new orders when Qtoo Business is in the background." )}
          </p>
        </div>
        {state === "needs_permission" && <button type="button" onClick={() => void enableNotifications()} className="min-h-11 rounded-xl bg-emerald-800 px-4 py-2 text-sm font-extrabold text-white">Enable notifications</button>}
        {state === "blocked" && <button type="button" onClick={() => void DeviceSettings.openNotificationSettings()} className="min-h-11 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-sm font-extrabold text-emerald-900">Open notification settings</button>}
        {state === "ready" && <button type="button" onClick={() => void DeviceSettings.openBatterySettings()} className="min-h-11 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-sm font-extrabold text-emerald-900">Battery settings</button>}
        {state === "error" && <button type="button" onClick={() => void enableNotifications()} className="min-h-11 rounded-xl border border-emerald-300 bg-white px-4 py-2 text-sm font-extrabold text-emerald-900">Try again</button>}
      </div>
      <p className="mt-2 text-xs leading-5 text-emerald-800">For timely alerts, allow Qtoo notifications and set battery use to Unrestricted on phones that restrict background activity. Android Force Stop and disabled notifications can stop delivery.</p>
    </section>
  );
}
