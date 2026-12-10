import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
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

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const todayOrderFilter = { createdAt: { gte: startOfToday, lte: endOfToday } };
    const dbStartedAt = performance.now();
    const [todayOrderCount, sales, onlineOrders, offlineOrders, totalOutlets, appDownloads] = await Promise.all([
      prisma.order.count({ where: todayOrderFilter }),
      prisma.order.aggregate({ where: todayOrderFilter, _sum: { total: true } }),
      prisma.payment.count({
        where: {
          method: { in: ["ONLINE", "UPI"] },
          status: "PAID",
          order: todayOrderFilter,
        },
      }),
      prisma.order.count({ where: { ...todayOrderFilter, type: "COUNTER" } }),
      prisma.outlet.count(),
      prisma.appDownloadMetric.findMany({
        where: { app: { in: ["business", "customer"] } },
        select: { app: true, total: true },
      }),
    ]);
    const dbDuration = performance.now() - dbStartedAt;

    return NextResponse.json({
      success: true,
      stats: {
        todaysOrders: todayOrderCount,
        todaysSales: sales._sum.total ?? 0,
        onlineOrders,
        offlineOrders,
        totalOutlets,
        appDownloads: {
          business: appDownloads.find((metric) => metric.app === "business")?.total ?? 0,
          customer: appDownloads.find((metric) => metric.app === "customer")?.total ?? 0,
        },
      },
    }, { headers: { "Cache-Control": "private, no-store", "Server-Timing": `db;dur=${dbDuration.toFixed(1)}, total;dur=${(performance.now() - startedAt).toFixed(1)}` } });
  } catch (error) {
    console.error("Admin stats error:", error);

    return NextResponse.json(
      {
        error: "Unable to load admin statistics.",
      },
      { status: 500 }
    );
  }
}
