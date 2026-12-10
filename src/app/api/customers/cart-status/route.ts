import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { items?: unknown };
    if (!Array.isArray(body.items) || body.items.length > 50 || body.items.some((item) =>
      !item || typeof item !== "object" ||
      typeof (item as { productId?: unknown }).productId !== "string" ||
      typeof (item as { outletId?: unknown }).outletId !== "string"
    )) {
      return NextResponse.json({ error: "Invalid cart items." }, { status: 400 });
    }

    const items = body.items as Array<{ productId: string; outletId: string }>;
    if (!items.length) return NextResponse.json({ outletActive: true, unavailableProductIds: [] });
    const outletIds = [...new Set(items.map((item) => item.outletId))];
    if (outletIds.length !== 1) return NextResponse.json({ outletActive: false, unavailableProductIds: [] });

    const products = await prisma.outletProduct.findMany({
      where: { id: { in: [...new Set(items.map((item) => item.productId))] }, outletId: outletIds[0] },
      select: {
        id: true,
        isAvailable: true,
        product: { select: { isActive: true } },
        outlet: { select: { isActive: true, company: { select: { isActive: true } } } },
      },
    });
    const outletActive = products.length > 0 && products.every((product) => product.outlet.isActive && product.outlet.company.isActive);
    const foundIds = new Set(products.map((product) => product.id));
    const unavailableProductIds = items
      .filter((item) => !foundIds.has(item.productId))
      .map((item) => item.productId)
      .concat(products.filter((product) => !product.isAvailable || !product.product.isActive).map((product) => product.id));

    return NextResponse.json({ outletActive, unavailableProductIds: [...new Set(unavailableProductIds)] });
  } catch (error) {
    console.error("Cart availability check failed:", error);
    return NextResponse.json({ error: "Unable to verify cart availability." }, { status: 500 });
  }
}
