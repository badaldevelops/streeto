import BusinessAdminOrderAlerts from "@/app/components/BusinessAdminOrderAlerts";
import NativeBusinessPushNotifications from "@/app/components/NativeBusinessPushNotifications";
import { requireRole } from "@/lib/route-access";
import type { ReactNode } from "react";

export default async function BusinessAdminLayout({
  children,
}: { children: ReactNode }) {
  await requireRole("BUSINESS_ADMIN");
  return (
    <>
      <BusinessAdminOrderAlerts />
      <NativeBusinessPushNotifications />
      {children}
    </>
  );
}
