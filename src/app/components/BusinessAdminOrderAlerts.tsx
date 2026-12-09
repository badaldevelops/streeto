"use client";

import { useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";
import BusinessOrderMonitor from "@/app/components/BusinessOrderMonitor";

const subscribe = () => () => undefined;

export default function BusinessAdminOrderAlerts() {
  const isNative = useSyncExternalStore(subscribe, () => Capacitor.isNativePlatform(), () => false);

  // The server layout has already authorized this route. Each monitor request
  // is also role-checked by its API, so an extra company request/poll is redundant.
  if (isNative) return null;

  return <BusinessOrderMonitor />;
}
