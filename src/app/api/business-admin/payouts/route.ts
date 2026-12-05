import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "BUSINESS_ADMIN" || !user.companyId) {
    return NextResponse.json({ error: "Business admin access is required." }, { status: 403 });
  }

  const [payments, businessOutlets, allocations] = await Promise.all([
    prisma.payment.findMany({
      where: {
        method: "ONLINE",
        status: "PAID",
        order: { status: { not: "CANCELLED" }, outlet: { companyId: user.companyId } },
      },
      select: {
        id: true,
        amount: true,
        outletPayoutStatus: true,
        outletPayoutReference: true,
        outletPayoutAt: true,
        createdAt: true,
        order: {
          select: {
            orderNumber: true,
            outlet: { select: { id: true, name: true } },
            platformCommission: true,
            platformCommissionGst: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.outlet.findMany({ where: { companyId: user.companyId }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.outletPayoutAllocation.findMany({
      where: { payment: { order: { outlet: { companyId: user.companyId } } } },
      select: { paymentId: true, amount: true, request: { select: { status: true } } },
    }),
  ]);

  const allocationTotals = new Map<string, { pending: number; paid: number; allocated: number }>();
  for (const allocation of allocations) {
    const total = allocationTotals.get(allocation.paymentId) ?? { pending: 0, paid: 0, allocated: 0 };
    total.allocated += allocation.amount;
    if (allocation.request.status === "PAID") total.paid += allocation.amount;
    else total.pending += allocation.amount;
    allocationTotals.set(allocation.paymentId, total);
  }

  const outlets = new Map<string, {
    outletId: string;
    outletName: string;
    totalEarned: number;
    dueAmount: number;
    withdrawableAmount: number;
    requestedAmount: number;
    dueCount: number;
    paidAmount: number;
    paidCount: number;
    duePayments: Array<{ id: string; orderNumber: string; amount: number; grossAmount: number; commissionAmount: number; commissionGst: number; createdAt: Date; payoutStatus: string }>;
    paidPayments: Array<{ orderNumber: string; amount: number; paidAt: Date | null; reference: string | null }>;
    requests: Array<{ id: string; amount: number; requestedAt: Date; status: string; paidAt: Date | null; utr: string | null }>;
  }>();

  for (const outlet of businessOutlets) {
    outlets.set(outlet.id, {
      outletId: outlet.id,
      outletName: outlet.name,
      totalEarned: 0,
      dueAmount: 0,
      withdrawableAmount: 0,
      requestedAmount: 0,
      dueCount: 0,
      paidAmount: 0,
      paidCount: 0,
      duePayments: [],
      paidPayments: [],
      requests: [],
    });
  }

  for (const payment of payments) {
    const outlet = payment.order.outlet;
    const summary = outlets.get(outlet.id) ?? {
      outletId: outlet.id,
      outletName: outlet.name,
      totalEarned: 0,
      dueAmount: 0,
      withdrawableAmount: 0,
      requestedAmount: 0,
      dueCount: 0,
      paidAmount: 0,
      paidCount: 0,
      duePayments: [],
      paidPayments: [],
      requests: [],
    };
    const payoutAmount = netOutletAmount(payment.amount, payment.order.platformCommission, payment.order.platformCommissionGst);
    summary.totalEarned += payoutAmount;
    if (payment.outletPayoutStatus === "PAID") {
      summary.paidAmount += payoutAmount;
      summary.paidCount += 1;
      summary.paidPayments.push({
        orderNumber: payment.order.orderNumber,
        amount: payoutAmount,
        paidAt: payment.outletPayoutAt,
        reference: payment.outletPayoutReference,
      });
    } else {
      const allocated = allocationTotals.get(payment.id) ?? { pending: 0, paid: 0, allocated: 0 };
      const legacyRequested = payment.outletPayoutStatus === "REQUESTED";
      const paidForPayment = Math.min(payoutAmount, allocated.paid);
      const outstanding = Math.max(0, roundMoney(payoutAmount - paidForPayment));
      const available = legacyRequested ? 0 : Math.max(0, roundMoney(payoutAmount - allocated.allocated));
      const requested = legacyRequested ? payoutAmount : Math.min(outstanding, allocated.pending);
      summary.paidAmount += paidForPayment;
      summary.dueAmount += outstanding;
      summary.requestedAmount += requested;
      summary.withdrawableAmount += available;
      if (outstanding > 0) summary.dueCount += 1;
      if (outstanding === 0 && payoutAmount > 0) summary.paidCount += 1;
      summary.duePayments.push({
        id: payment.id,
        orderNumber: payment.order.orderNumber,
        amount: payoutAmount,
        grossAmount: payment.amount,
        commissionAmount: payment.order.platformCommission,
        commissionGst: payment.order.platformCommissionGst,
        createdAt: payment.createdAt,
        payoutStatus: legacyRequested || allocated.pending > 0 ? "REQUESTED" : "PENDING",
      });
    }
    outlets.set(outlet.id, summary);
  }

  const payoutRequests = await prisma.outletPayoutRequest.findMany({
    where: { outlet: { companyId: user.companyId } },
    select: { id: true, outletId: true, amount: true, requestedAt: true, status: true, paidAt: true, utr: true },
    orderBy: { requestedAt: "desc" },
    take: 100,
  });
  for (const request of payoutRequests) {
    const summary = outlets.get(request.outletId);
    summary?.requests.push({ id: request.id, amount: request.amount, requestedAt: request.requestedAt, status: request.status, paidAt: request.paidAt, utr: request.utr });
  }

  return NextResponse.json({
    success: true,
    outlets: [...outlets.values()].sort((a, b) => a.outletName.localeCompare(b.outletName)),
    note: "Outlet balance is the net amount after Qtoo's 2% fee and 18% GST on that fee. Cashfree processing fees, if applicable, are deducted separately from the merchant settlement.",
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "BUSINESS_ADMIN" || !user.companyId) {
    return NextResponse.json({ error: "Business admin access is required." }, { status: 403 });
  }
  const body = await request.json().catch(() => null) as { outletId?: unknown; amount?: unknown } | null;
  const outletId = typeof body?.outletId === "string" ? body.outletId : "";
  const amountValue = typeof body?.amount === "number" ? body.amount : Number.NaN;
  const requestedAmount = roundMoney(amountValue);
  if (!outletId || !Number.isFinite(amountValue) || !Number.isFinite(requestedAmount) || requestedAmount <= 0 || Math.abs(requestedAmount - amountValue) > 0.001) {
    return NextResponse.json({ error: "Choose an outlet and enter a valid withdrawal amount." }, { status: 400 });
  }

  const outlet = await prisma.outlet.findFirst({
    where: { id: outletId, companyId: user.companyId },
    select: { id: true },
  });
  if (!outlet) return NextResponse.json({ error: "Outlet not found for this business." }, { status: 404 });

  try {
    const payoutRequest = await prisma.$transaction(async (tx) => {
      // Serialize withdrawal requests for this outlet so concurrent requests
      // cannot reserve the same earned balance twice.
      await tx.$queryRaw`SELECT "id" FROM "Outlet" WHERE "id" = ${outlet.id} FOR UPDATE`;
      const duePayments = await tx.payment.findMany({
        where: {
          method: "ONLINE",
          status: "PAID",
          outletPayoutStatus: "PENDING",
          order: { status: { not: "CANCELLED" }, outletId: outlet.id },
        },
        select: { id: true, amount: true, order: { select: { platformCommission: true, platformCommissionGst: true } } },
        orderBy: { createdAt: "asc" },
      });
      if (!duePayments.length) throw new Error("This outlet has no withdrawable balance.");

      const paymentIds = duePayments.map((payment) => payment.id);
      const existingAllocations = await tx.outletPayoutAllocation.findMany({
        where: { paymentId: { in: paymentIds } },
        select: { paymentId: true, amount: true },
      });
      const allocatedByPayment = new Map<string, number>();
      for (const allocation of existingAllocations) allocatedByPayment.set(allocation.paymentId, (allocatedByPayment.get(allocation.paymentId) ?? 0) + allocation.amount);
      const availableByPayment = duePayments.map((payment) => ({
        paymentId: payment.id,
        cents: Math.max(0, Math.round(netOutletAmount(payment.amount, payment.order.platformCommission, payment.order.platformCommissionGst) * 100) - Math.round((allocatedByPayment.get(payment.id) ?? 0) * 100)),
      }));
      const requestedCents = Math.round(requestedAmount * 100);
      const availableCents = availableByPayment.reduce((sum, payment) => sum + payment.cents, 0);
      if (requestedCents > availableCents) throw new Error("The withdrawal amount is higher than your available balance.");

      const created = await tx.outletPayoutRequest.create({
        data: { outletId: outlet.id, amount: requestedAmount, requestedByUserId: user.id },
        select: { id: true, amount: true, requestedAt: true },
      });
      let remainingCents = requestedCents;
      const allocationRows = availableByPayment.flatMap((payment) => {
        const cents = Math.min(payment.cents, remainingCents);
        remainingCents -= cents;
        return cents > 0 ? [{ requestId: created.id, paymentId: payment.paymentId, amount: cents / 100 }] : [];
      });
      if (remainingCents !== 0) throw new Error("The balance changed while requesting payout. Refresh and try again.");
      await tx.outletPayoutAllocation.createMany({ data: allocationRows });
      return { ...created, paymentCount: allocationRows.length };
    });
    return NextResponse.json({ success: true, payoutRequest });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Unable to request payout.";
    const conflict = message.includes("no withdrawable balance") || message.includes("higher than your available balance") || message.includes("balance changed");
    return NextResponse.json({ error: message }, { status: conflict ? 409 : 500 });
  }
}

function netOutletAmount(grossAmount: number, commission: number, gst: number) {
  return Math.max(0, Math.round((grossAmount - commission - gst) * 100) / 100);
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}
