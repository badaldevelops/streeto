export type AdminCapability = "view" | "add" | "edit" | "approve" | "reject" | "assign" | "export" | "manage" | "salary.view" | "terminate";

type PermissionUser = {
  role: string;
  employee?: {
    status: string;
    role: { isActive: boolean; permissions: unknown } | null;
  } | null;
};

export function hasAdminPermission(user: PermissionUser, module: string, capability: AdminCapability) {
  if (user.role === "SUPER_ADMIN") return true;
  if (user.role !== "EMPLOYEE" || user.employee?.status !== "ACTIVE" || !user.employee.role?.isActive) return false;
  const permissions = user.employee.role.permissions;
  if (!Array.isArray(permissions) || permissions.some((value) => typeof value !== "string")) return false;
  const grants = permissions as string[];
  return grants.includes(`${module}.${capability}`) || grants.includes("*");
}
