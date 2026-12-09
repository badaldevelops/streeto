import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type BusinessAdmin = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>> & { companyId: string };

async function getBusinessAdmin(): Promise<BusinessAdmin | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== "BUSINESS_ADMIN" || !user.companyId) return null;
  return user as BusinessAdmin;
}

export async function POST(request: Request) {
  try {
    const user = await getBusinessAdmin();
    if (!user) {
      return NextResponse.json({ error: "Business Admin access required." }, { status: 403 });
    }

    const body = await request.json().catch(() => null) as { token?: unknown; soundVersion?: unknown } | null;
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const soundVersion = body?.soundVersion === 3 ? 3 : 2;
    if (token.length < 20 || token.length > 8192 || !/^[A-Za-z0-9:_-]+$/.test(token)) {
      return NextResponse.json({ error: "Invalid Android push token." }, { status: 400 });
    }

    await prisma.businessNativePushToken.upsert({
      where: { token },
      create: { token, userId: user.id, companyId: user.companyId, soundVersion },
      update: { userId: user.id, companyId: user.companyId, soundVersion },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Save Android business push token error:", error);
    return NextResponse.json({ error: "Unable to enable Android order alerts." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getBusinessAdmin();
    if (!user) {
      return NextResponse.json({ error: "Business Admin access required." }, { status: 403 });
    }

    const body = await request.json().catch(() => null) as { token?: unknown } | null;
    if (typeof body?.token === "string") {
      await prisma.businessNativePushToken.deleteMany({
        where: { token: body.token, userId: user.id, companyId: user.companyId },
      });
    } else {
      await prisma.businessNativePushToken.deleteMany({ where: { userId: user.id, companyId: user.companyId } });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Remove Android business push token error:", error);
    return NextResponse.json({ error: "Unable to disable Android order alerts." }, { status: 500 });
  }
}
