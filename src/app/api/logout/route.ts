import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (user?.role === "BUSINESS_ADMIN") {
      await prisma.businessNativePushToken.deleteMany({ where: { userId: user.id } });
    }
  } catch (error) {
    // Logout must still clear the session even if device cleanup is unavailable.
    console.error("Remove Android order alerts during logout failed:", error);
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set("session", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: new Date(0),
    path: "/",
  });
  response.cookies.set("session", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: new Date(0),
    path: "/",
    domain: ".qtoo.in",
  });
  return response;
}
