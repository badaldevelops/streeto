import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

function commissionDisabled() {
  return NextResponse.json({ error: "Qtoo currently charges no commission." }, { status: 410 });
}

export async function GET() {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Access denied." }, { status: admin ? 403 : 401 });
  }
  return commissionDisabled();
}

export async function POST() {
  const admin = await getCurrentUser();
  if (!admin || admin.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Access denied." }, { status: admin ? 403 : 401 });
  }
  return commissionDisabled();
}
