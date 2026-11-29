import { requireRole } from "@/lib/route-access";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function AdminLayout({
  children,
}: LayoutProps<"/admin">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "SUPER_ADMIN" && user.role !== "EMPLOYEE") {
    await requireRole("SUPER_ADMIN");
  }
  return children;
}
