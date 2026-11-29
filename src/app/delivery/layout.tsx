import { requireRole } from "@/lib/route-access";
import type { ReactNode } from "react";

export default async function DeliveryLayout({
  children,
}: { children: ReactNode }) {
  await requireRole("DELIVERY_STAFF");
  return children;
}
