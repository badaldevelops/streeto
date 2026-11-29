import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const categories = ["ORDER", "PAYMENT", "REFUND", "ACCOUNT", "OTHER"] as const;
const ticketNumber = () => `QT-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 5).toUpperCase()}`;

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER") return NextResponse.json({ error: "Sign in to view your support requests." }, { status: 401 });

  try {
    const tickets = await prisma.supportTicket.findMany({
      where: { customerId: user.id, source: "CUSTOMER" },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true, ticketNumber: true, subject: true, description: true, category: true,
        status: true, resolution: true, createdAt: true, updatedAt: true,
        order: { select: { id: true, orderNumber: true } },
        comments: {
          where: { isInternal: false }, orderBy: { createdAt: "asc" }, take: 25,
          select: { id: true, body: true, createdAt: true, author: { select: { name: true } } },
        },
      },
    });
    return NextResponse.json({ success: true, tickets }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Customer support history failed:", error);
    return NextResponse.json({ error: "Unable to load support requests." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER") return NextResponse.json({ error: "Sign in to contact Qtoo support." }, { status: 401 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const subject = typeof body?.subject === "string" ? body.subject.trim().slice(0, 180) : "";
  const description = typeof body?.description === "string" ? body.description.trim().slice(0, 4000) : "";
  const category = typeof body?.category === "string" && categories.includes(body.category as typeof categories[number]) ? body.category : "OTHER";
  const orderId = typeof body?.orderId === "string" ? body.orderId.trim().slice(0, 100) : "";
  if (subject.length < 4 || description.length < 10) return NextResponse.json({ error: "Add a clear subject and at least 10 characters describing the issue." }, { status: 400 });

  try {
    let linkedOrder: { id: string; outlet: { companyId: string } } | null = null;
    if (orderId) {
      linkedOrder = await prisma.order.findFirst({ where: { id: orderId, customerId: user.id }, select: { id: true, outlet: { select: { companyId: true } } } });
      if (!linkedOrder) return NextResponse.json({ error: "That order is not available in your account." }, { status: 404 });
    }
    const created = await prisma.supportTicket.create({
      data: {
        ticketNumber: ticketNumber(), subject, description, category,
        priority: category === "PAYMENT" || category === "REFUND" ? "HIGH" : "NORMAL",
        status: "OPEN", source: "CUSTOMER", customerId: user.id,
        orderId: linkedOrder?.id ?? null, companyId: linkedOrder?.outlet.companyId ?? null,
      },
      select: { id: true, ticketNumber: true, subject: true, category: true, status: true, createdAt: true },
    });
    return NextResponse.json({ success: true, ticket: created }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Customer support request failed:", error);
    return NextResponse.json({ error: "Unable to send your support request right now." }, { status: 500 });
  }
}
