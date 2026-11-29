import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifySession } from "@/lib/session";

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("session")?.value;

  if (!sessionToken) {
    return null;
  }

  const session = await verifySession(sessionToken);

  if (!session) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: {
      id: session.userId,
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      companyId: true,
      sessionVersion: true,
      company: {
        select: { isActive: true },
      },
      employeeProfile: {
        select: {
          id: true,
          employeeCode: true,
          status: true,
          city: true,
          area: true,
          role: { select: { name: true, permissions: true, isActive: true } },
        },
      },
    },
  });

  if (
    !user ||
    user.sessionVersion !== session.sessionVersion ||
    (user.role === "BUSINESS_ADMIN" && !user.company?.isActive) ||
    (user.role === "EMPLOYEE" && (!user.isActive || user.employeeProfile?.status !== "ACTIVE"))
  ) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    companyId: user.companyId,
    employee: user.employeeProfile,
  };
}
