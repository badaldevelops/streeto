import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST() {
  const employee = await getCurrentUser();
  if (!employee) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  if (employee.role !== "EMPLOYEE") return NextResponse.json({ error: "This action is for employee accounts." }, { status: 403 });

  await prisma.user.update({ where: { id: employee.id }, data: { sessionVersion: { increment: 1 } } });
  const response = NextResponse.json({ success: true, message: "Your employee account has been signed out on every device." });
  response.cookies.set("session", "", { httpOnly: true, secure: true, sameSite: "lax", expires: new Date(0), path: "/", domain: ".qtoo.in" });
  return response;
}
