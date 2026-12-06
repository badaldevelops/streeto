import { requireRole } from "@/lib/route-access";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import AdminShell from "./AdminShell";

export default async function AdminLayout({
  children,
}: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "SUPER_ADMIN" && user.role !== "EMPLOYEE") {
    await requireRole("SUPER_ADMIN");
  }
  return <AdminShell role={user.role} name={user.name}>{children}</AdminShell>;
}
