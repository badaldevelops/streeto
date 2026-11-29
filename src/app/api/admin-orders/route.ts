import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request: Request) {
  const startedAt = performance.now();
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        {
          error: "Please login first.",
        },
        { status: 401 }
      );
    }

    if (user.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        {
          error: "Access denied.",
        },
        { status: 403 }
      );
    }

    const url = new URL(request.url);
    const pageSizeValue = Number(url.searchParams.get("limit") ?? 30);
    const pageSize = Number.isFinite(pageSizeValue)
      ? Math.min(50, Math.max(1, Math.floor(pageSizeValue)))
      : 30;
    const cursorId = url.searchParams.get("cursor")?.trim();
    const rows = await prisma.order.findMany({
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      take: pageSize + 1,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        orderNumber: true,
        type: true,
        status: true,
        subtotal: true,
        deliveryCharge: true,
        total: true,
        deliveryAddress: true,
        customerPhone: true,
        customerName: true,
        createdAt: true,
        customer: {
          select: { name: true, email: true, phone: true },
        },
        outlet: {
          select: { name: true },
        },
        items: {
          select: {
            id: true,
            quantity: true,
            unitPrice: true,
            totalPrice: true,
            addOns: true,
            product: {
              select: { name: true },
            },
          },
        },
        payment: { select: { amount: true, method: true, status: true } },
        delivery: { select: { status: true } },
      },
    });
    const hasMore = rows.length > pageSize;
    const orders = hasMore ? rows.slice(0, pageSize) : rows;

    return NextResponse.json({
      success: true,
      orders,
      nextCursor: hasMore ? orders[orders.length - 1]?.id ?? null : null,
    }, { headers: {
      "Cache-Control": "private, no-store",
      "Server-Timing": `total;dur=${(performance.now() - startedAt).toFixed(1)}`,
    } });
  } catch (error) {
    console.error("Admin orders error:", error);

    return NextResponse.json(
      {
        error: "Unable to load orders.",
      },
      { status: 500 }
    );
  }
}
