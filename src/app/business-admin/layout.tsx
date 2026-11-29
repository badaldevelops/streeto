import BusinessAdminOrderAlerts from "@/app/components/BusinessAdminOrderAlerts";
import NativeBusinessPushNotifications from "@/app/components/NativeBusinessPushNotifications";
import { requireRole } from "@/lib/route-access";

export default async function BusinessAdminLayout({
  children,
}: LayoutProps<"/business-admin">) {
  await requireRole("BUSINESS_ADMIN");
  return (
    <>
      <BusinessAdminOrderAlerts />
      <NativeBusinessPushNotifications />
      {children}
    </>
  );
}
