import { requireRole } from "@/lib/route-access";
import type { ReactNode } from "react";

export default async function MyOrdersLayout({
  children,
}: { children: ReactNode }) {
  await requireRole("CUSTOMER");
  return children;
}
