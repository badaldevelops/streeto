import BusinessAdminOrderAlerts from "@/app/components/BusinessAdminOrderAlerts";
import NativeBusinessPushNotifications from "@/app/components/NativeBusinessPushNotifications";
import BusinessAppDownloadBanner from "@/app/components/BusinessAppDownloadBanner";
import { requireRole } from "@/lib/route-access";
import type { ReactNode } from "react";

export default async function BusinessAdminLayout({
  children,
}: { children: ReactNode }) {
  await requireRole("BUSINESS_ADMIN");
  return (
    <>
      <BusinessAppDownloadBanner />
      <BusinessAdminOrderAlerts />
      <NativeBusinessPushNotifications />
      {children}
    </>
  );
}
