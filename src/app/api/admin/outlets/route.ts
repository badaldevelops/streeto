import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request: Request) {
  const startedAt = performance.now();
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "Please login first." },
        { status: 401 }
      );
    }

    if (user.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Access denied." },
        { status: 403 }
      );
    }

    const url = new URL(request.url);
    if (url.searchParams.get("summary") === "1") {
      const [allCities, activeCities] = await Promise.all([
        prisma.outlet.groupBy({ by: ["city"], _count: { _all: true }, orderBy: { city: "asc" } }),
        prisma.outlet.groupBy({ by: ["city"], where: { isActive: true }, _count: { _all: true } }),
      ]);
      const activeCounts = new Map(activeCities.map((entry) => [entry.city ?? "", entry._count._all]));
      const cities = allCities.map((entry) => ({
        city: entry.city?.trim() || "City not set",
        total: entry._count._all,
        active: activeCounts.get(entry.city ?? "") ?? 0,
      }));
      return NextResponse.json({
        success: true,
        cities,
        totalOutlets: allCities.reduce((total, entry) => total + entry._count._all, 0),
        totalActive: activeCities.reduce((total, entry) => total + entry._count._all, 0),
      }, { headers: {
        "Cache-Control": "private, no-store",
        "Server-Timing": `total;dur=${(performance.now() - startedAt).toFixed(1)}`,
      } });
    }

    const cityParam = url.searchParams.get("city")?.trim();
    const pageSizeValue = Number(url.searchParams.get("limit") ?? 40);
    const pageSize = Number.isFinite(pageSizeValue)
      ? Math.min(100, Math.max(1, Math.floor(pageSizeValue)))
      : 40;
    const cursorId = url.searchParams.get("cursor")?.trim();
    const cityNotSet = cityParam?.toLowerCase() === "city not set";
    const where = cityParam
      ? cityNotSet
        ? { OR: [{ city: null }, { city: "" }] }
        : { city: { equals: cityParam, mode: "insensitive" as const } }
      : undefined;

    const [rows, totalCount] = await Promise.all([
      prisma.outlet.findMany({
      ...(where ? { where } : {}),
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      take: pageSize + 1,
      orderBy: [
        {
          company: {
            name: "asc",
          },
        },
        {
          name: "asc",
        },
        { id: "asc" },
      ],
      include: {
        company: {
          select: {
            id: true,
            name: true,
          },
        },
        users: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
            isActive: true,
          },
          orderBy: {
            name: "asc",
          },
          take: 10,
        },
        _count: {
          select: {
            orders: true,
            users: true,
            payoutRequests: true,
          },
        },
      },
      }),
      where ? prisma.outlet.count({ where }) : Promise.resolve(undefined),
    ]);
    const hasMore = rows.length > pageSize;
    const outlets = hasMore ? rows.slice(0, pageSize) : rows;

    return NextResponse.json({
      success: true,
      outlets,
      ...(totalCount === undefined ? {} : { totalCount }),
      nextCursor: hasMore ? outlets[outlets.length - 1]?.id ?? null : null,
    }, { headers: {
      "Cache-Control": "private, no-store",
      "Server-Timing": `total;dur=${(performance.now() - startedAt).toFixed(1)}`,
    } });
  } catch (error) {
    console.error("Super Admin outlets error:", error);

    return NextResponse.json(
      { error: "Unable to load outlets." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Please login first." }, { status: 401 });
    if (user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Access denied." }, { status: 403 });

    const body = (await request.json()) as Record<string, unknown>;
    const outletId = typeof body.outletId === "string" ? body.outletId.trim() : "";
    if (!outletId || typeof body.isActive !== "boolean") {
      return NextResponse.json({ error: "Outlet and active status are required." }, { status: 400 });
    }

    const result = await prisma.outlet.updateMany({ where: { id: outletId }, data: { isActive: body.isActive } });
    if (result.count === 0) return NextResponse.json({ error: "Outlet not found." }, { status: 404 });
    return NextResponse.json({ success: true, isActive: body.isActive });
  } catch (error) {
    console.error("Super Admin update outlet status error:", error);
    return NextResponse.json({ error: "Unable to update outlet status." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Please login first." }, { status: 401 });
    if (user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Access denied." }, { status: 403 });

    const body = (await request.json()) as Record<string, unknown>;
    const outletId = typeof body.outletId === "string" ? body.outletId.trim() : "";
    if (!outletId) return NextResponse.json({ error: "Outlet ID is required." }, { status: 400 });

    const result = await prisma.outlet.updateMany({ where: { id: outletId }, data: { isActive: false } });
    if (result.count === 0) return NextResponse.json({ error: "Outlet not found." }, { status: 404 });
    return NextResponse.json({ success: true, message: "Outlet deactivated. Its orders and financial records have been preserved." });
  } catch (error) {
    console.error("Super Admin delete outlet error:", error);
    return NextResponse.json({ error: "Unable to deactivate outlet." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({ error: "Please login first." }, { status: 401 });
    }

    if (user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Only Super Admin can create outlets." }, { status: 403 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const companyId = typeof body.companyId === "string" ? body.companyId.trim() : "";

    if (!name || !companyId) {
      return NextResponse.json({ error: "Outlet name and business are required." }, { status: 400 });
    }

    const company = await prisma.company.findUnique({ where: { id: companyId }, select: { id: true } });
    if (!company) {
      return NextResponse.json({ error: "Business not found." }, { status: 404 });
    }

    const outlet = await prisma.outlet.create({
      data: {
        name,
        companyId,
        city: typeof body.city === "string" ? body.city.trim() || null : null,
        address: typeof body.address === "string" ? body.address.trim() || null : null,
        phone: typeof body.phone === "string" ? body.phone.trim() || null : null,
        isActive: true,
      },
      include: { company: { select: { id: true, name: true } } },
    });

    return NextResponse.json({ success: true, outlet }, { status: 201 });
  } catch (error) {
    console.error("Super Admin create outlet error:", error);
    return NextResponse.json({ error: "Unable to create outlet." }, { status: 500 });
  }
}
