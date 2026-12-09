import { env } from "cloudflare:workers";
import { prisma } from "@/lib/prisma";

type FirebaseBindings = typeof env & {
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_CLIENT_EMAIL?: string;
  FIREBASE_PRIVATE_KEY?: string;
};

type FirebaseServiceAccount = {
  projectId: string;
  clientEmail: string;
  privateKey: string;
};

const fcmScope = "https://www.googleapis.com/auth/firebase.messaging";
const fcmTokenEndpoint = "https://oauth2.googleapis.com/token";
let cachedAccessToken: { value: string; expiresAt: number } | null = null;

function getServiceAccount(): FirebaseServiceAccount | null {
  const bindings = env as FirebaseBindings;
  const projectId = bindings.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = bindings.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = bindings.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  if (!projectId || !clientEmail || !privateKey) return null;
  return { projectId, clientEmail, privateKey };
}

function encodeBase64Url(value: string | Uint8Array) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";
  for (let index = 0; index < bytes.length; index += 1) binary += String.fromCharCode(bytes[index]);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function decodePrivateKey(pem: string) {
  const body = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");
  const binary = atob(body);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function createAccessToken(account: FirebaseServiceAccount) {
  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedAccessToken.value;
  }

  const issuedAt = Math.floor(Date.now() / 1000);
  const unsigned = `${encodeBase64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${encodeBase64Url(JSON.stringify({
    iss: account.clientEmail,
    scope: fcmScope,
    aud: fcmTokenEndpoint,
    iat: issuedAt,
    exp: issuedAt + 3600,
  }))}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    decodePrivateKey(account.privateKey),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned)));
  const assertion = `${unsigned}.${encodeBase64Url(signature)}`;
  const response = await fetch(fcmTokenEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    console.error("Firebase OAuth token request failed with status:", response.status);
    throw new Error("Firebase authentication failed.");
  }

  const result = await response.json() as { access_token?: string; expires_in?: number };
  if (!result.access_token) throw new Error("Firebase did not return an access token.");
  cachedAccessToken = {
    value: result.access_token,
    expiresAt: Date.now() + Math.max(60, result.expires_in ?? 3600) * 1000 - 60_000,
  };
  return result.access_token;
}

export async function sendNativeBusinessOrderPush(
  companyId: string,
  order: { id: string; orderNumber: string; total: number },
) {
  const account = getServiceAccount();
  if (!account) {
    console.error("Native business push is not configured: Firebase service account secrets are missing.");
    return;
  }

  try {
    const devices = await prisma.businessNativePushToken.findMany({
      where: { companyId },
      select: { id: true, token: true, soundVersion: true },
    });
    if (!devices.length) return;

    const accessToken = await createAccessToken(account);
    const orderPath = `/business-admin/orders?orderId=${encodeURIComponent(order.id)}`;
    const message = {
      notification: {
        title: "New Qtoo order",
        body: `Payment received. Order #${order.orderNumber} · ₹${order.total.toFixed(0)} is confirmed.`,
      },
      data: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        url: orderPath,
      },
      android: {
        priority: "HIGH",
        ttl: "86400s",
        notification: {
          channel_id: "qtoo_order_alerts_v2",
          sound: "qtoo_order_bell",
          tag: `qtoo-order-${order.id}`,
          visibility: "PRIVATE",
        },
      },
    };

    await Promise.allSettled(devices.map(async (device) => {
      const usesCustomerRing = device.soundVersion >= 3;
      const deviceMessage = {
        ...message,
        android: {
          ...message.android,
          notification: {
            ...message.android.notification,
            channel_id: usesCustomerRing ? "qtoo_customer_ring_v3" : "qtoo_order_alerts_v2",
            sound: usesCustomerRing ? "qtoo_customer_order_ring" : "qtoo_order_bell",
          },
        },
      };
      const response = await fetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(account.projectId)}/messages:send`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message: { ...deviceMessage, token: device.token } }),
        signal: AbortSignal.timeout(5000),
      });

      if (response.ok) return;
      const errorBody = await response.json().catch(() => ({})) as {
        error?: { details?: Array<{ errorCode?: string }> };
      };
      const isUnregistered = response.status === 404 ||
        errorBody.error?.details?.some((detail) => detail.errorCode === "UNREGISTERED");
      if (isUnregistered) {
        await prisma.businessNativePushToken.deleteMany({ where: { id: device.id } });
        return;
      }
      console.error("Native business order push failed with status:", response.status);
    }));
  } catch (error) {
    console.error("Native business order push failed:", error instanceof Error ? error.message : "Unknown FCM error");
  }
}
