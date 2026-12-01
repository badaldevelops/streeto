"use client";

import { useEffect, useState } from "react";
import CashfreePayButton from "../components/CashfreePayButton";
import OrderRating from "../components/OrderRating";
import { useCart } from "../components/CartProvider";
import { readOrderItemOptions } from "@/lib/product-variants";

const pendingPaymentOrderKey = "qtoo:customer-pending-payment-order";

type OrderItem = {
  id: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  addOns: unknown;
  sgstAmount: number;
  cgstAmount: number;
  product: {
    name: string;
  };
};

type Outlet = {
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
};

type Order = {
  id: string;
  orderNumber: string;
  type: string;
  customerName: string | null;
  guestCount: number | null;
  dineInTime: string | null;
  status: string;
  queueNumber: number | null;
  queuePosition: number | null;
  subtotal: number;
  sgstAmount: number;
  cgstAmount: number;
  gstin: string | null;
  deliveryCharge: number;
  total: number;
  payment: { status: string; method: string; gatewaySessionId: string | null } | null;
  deliveryAddress: string | null;
  customizationNote: string | null;
  createdAt: string;
  outlet: Outlet | null;
  items: OrderItem[];
  rating: { stars: number; updatedAt: string } | null;
};

type Customer = {
  name: string;
  email: string;
  phone: string;
};

const deliveryStatuses = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "ASSIGNED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

const selfReceiveStatuses = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "COMPLETED",
];

function getStatusLabel(status: string) {
  const labels: Record<string, string> = {
    PAYMENT_PENDING: "Payment Pending",
    PLACED: "Order Placed",
    ACCEPTED: "Order Accepted",
    PREPARING: "Preparing",
    READY: "Ready",
    ASSIGNED: "Delivery Assigned",
    OUT_FOR_DELIVERY: "Out for Delivery",
    DELIVERED: "Delivered",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };

  return labels[status] || status;
}

function getStatusTone(status: string) {
  if (status === "CANCELLED" || status === "FAILED") return "border-red-200 bg-red-50 text-red-700";
  if (status === "COMPLETED" || status === "DELIVERED" || status === "PAID") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (status === "PENDING" || status === "PAYMENT_PENDING") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-orange-200 bg-orange-50 text-orange-800";
}

function getStatusMessage(status: string, orderType: string) {
  if (status === "PLACED") {
    return "Your order has been received.";
  }

  if (status === "ACCEPTED") {
    return "Your order has been accepted by the outlet.";
  }

  if (status === "PREPARING") {
    return "Your Dabeli is being prepared.";
  }

  if (status === "READY") {
    if (orderType === "SELF_RECEIVE") {
      return "Your order is ready. Please collect it from the outlet.";
    }
    if (orderType === "DINE_IN") {
      return "Your order is ready. Please enjoy it at the outlet.";
    }

    return "Your order is ready for delivery.";
  }

  if (status === "ASSIGNED") {
    return "A delivery person has been assigned to your order.";
  }

  if (status === "OUT_FOR_DELIVERY") {
    return "Your order is on the way.";
  }

  if (status === "DELIVERED") {
    return "Your order has been delivered.";
  }

  if (status === "COMPLETED") {
    return "Your order has been completed.";
  }

  if (status === "CANCELLED") {
    return "This order has been cancelled.";
  }

  return "";
}

function formatDate(date: string) {
  return new Date(date).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getOutletDirectionsUrl(outlet: Outlet) {
  if (outlet.latitude === null || outlet.longitude === null) {
    return null;
  }

  return `https://www.google.com/maps/dir/?api=1&destination=${outlet.latitude},${outlet.longitude}`;
}

function OrderProgress({ order }: { order: Order }) {
  if (order.status === "CANCELLED") {
    return (
      <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-red-100 text-xl">
            ✕
          </div>

          <div>
            <p className="font-black text-red-700">
              Order Cancelled
            </p>

            <p className="mt-1 text-sm font-medium text-red-600">
              {getStatusMessage(order.status, order.type)}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const statuses =
    order.type === "DELIVERY"
      ? deliveryStatuses
      : selfReceiveStatuses;

  const currentIndex = statuses.indexOf(order.status);

  return (
    <div className="mt-5 overflow-hidden rounded-[24px] border border-orange-100 bg-gradient-to-br from-orange-50 via-white to-red-50 p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-orange-500">
            Live Order Status
          </p>

          <h3 className="mt-1 text-xl font-black text-gray-950">
            {getStatusLabel(order.status)}
          </h3>

          <p className="mt-1 text-sm font-medium leading-6 text-gray-500">
            {getStatusMessage(order.status, order.type)}
          </p>
        </div>

      </div>

      <div className="mt-7">
        <div className="relative">
          <div className="absolute left-4 right-4 top-4 h-1 rounded-full bg-orange-100" />

          <div
            className="absolute left-4 top-4 h-1 rounded-full bg-gradient-to-r from-orange-500 to-red-500 transition-all duration-500"
            style={{
              width:
                currentIndex <= 0
                  ? "0%"
                  : `calc(${(currentIndex / (statuses.length - 1)) * 100}% - 32px)`,
            }}
          />

          <div className="relative flex justify-between gap-2">
            {statuses.map((status, index) => {
              const completed = index <= currentIndex;
              const current = status === order.status;

              return (
                <div
                  key={status}
                  className="flex min-w-0 flex-1 flex-col items-center text-center"
                >
                  <div
                    className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs font-black transition-all ${
                      completed
                        ? "bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-lg shadow-orange-200"
                        : "border-2 border-orange-100 bg-white text-gray-400"
                    } ${
                      current
                        ? "ring-4 ring-orange-100"
                        : ""
                    }`}
                  >
                    {completed ? "✓" : index + 1}
                  </div>

                  <p
                    className={`mt-3 max-w-[90px] text-[10px] font-extrabold leading-4 sm:text-xs ${
                      current
                        ? "text-orange-600"
                        : completed
                        ? "text-gray-700"
                        : "text-gray-400"
                    }`}
                  >
                    {getStatusLabel(status)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function MyOrdersPage() {
  const { clearCart } = useCart();
  const [orders, setOrders] = useState<Order[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cashfreeMode, setCashfreeMode] = useState<"sandbox" | "production">("sandbox");

  async function loadOrders(showLoading = false) {
    try {
      if (showLoading) {
        setLoading(true);
      }

      // The server sends this success flag only after Cashfree payment has
      // been verified. Clear the cart before fetching order history so a
      // temporary history API error cannot leave a paid order in the cart.
      const currentUrl = new URL(window.location.href);
      if (currentUrl.searchParams.get("payment") === "success") {
        clearCart();
        try {
          window.localStorage.removeItem(pendingPaymentOrderKey);
        } catch {
          // Cart state is cleared in memory even when browser storage is unavailable.
        }
        currentUrl.searchParams.delete("payment");
        window.history.replaceState(
          window.history.state,
          "",
          `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`
        );
      }

      const response = await fetch("/api/my-orders", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Unable to load orders.");
        return;
      }

      const loadedOrders: Order[] = data.orders || [];
      // Cashfree's return URL normally carries payment=success. Also handle
      // providers that return to the order page without that flag: only clear
      // after the exact checkout order has a server-confirmed PAID status.
      try {
        const pendingOrderId = window.localStorage.getItem(pendingPaymentOrderKey);
        if (pendingOrderId && loadedOrders.some((order) => order.id === pendingOrderId && order.payment?.status === "PAID")) {
          clearCart();
          window.localStorage.removeItem(pendingPaymentOrderKey);
        }
      } catch {
        // The normal verified payment return above remains the fallback.
      }
      setOrders(loadedOrders);
      setCustomer(data.customer || null);
      if (data.cashfreeMode === "sandbox" || data.cashfreeMode === "production") setCashfreeMode(data.cashfreeMode);
      setError("");

    } catch (error) {
      console.error(error);

      if (showLoading) {
        setError(
          "Something went wrong while loading your orders."
        );
      }
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    loadOrders(true);

    const interval = setInterval(() => {
      loadOrders(false);
    }, 5000);

    return () => {
      clearInterval(interval);
    };
  }, []);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#fffaf5] px-3 py-5 sm:px-6 sm:py-8 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="animate-pulse">
            <div className="h-4 w-28 rounded-full bg-orange-100" />
            <div className="mt-4 h-10 w-64 rounded-xl bg-orange-100" />
            <div className="mt-3 h-4 w-80 rounded-full bg-orange-50" />

            <div className="mt-8 h-64 rounded-[28px] bg-white shadow-sm ring-1 ring-orange-100" />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f8f7f4] px-3 py-5 sm:px-6 sm:py-9 lg:px-8">
      <div className="mx-auto max-w-4xl">
        {/* HEADER */}
        <div className="mb-5 rounded-3xl border border-gray-200 bg-white p-5 shadow-sm sm:mb-7 sm:flex sm:items-center sm:justify-between sm:p-7">
          <div className="min-w-0">
            <a
              href="/"
              className="inline-flex items-center gap-2 text-sm font-bold text-emerald-800 transition hover:text-emerald-950"
            >
              <span aria-hidden="true">←</span> Back to menu
            </a>

            <h1 className="mt-4 text-3xl font-black tracking-tight text-gray-950 sm:text-4xl">
              My Orders
            </h1>

            {customer && (
              <p className="mt-1 text-sm font-medium text-gray-600">
                Order history for {customer.name}
              </p>
            )}
            <p className="mt-1 text-sm text-gray-500">Your orders from the past 7 days</p>
          </div>

          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-900 sm:mt-0">
            <span aria-hidden="true">🧾</span>
            {orders.length} {orders.length === 1 ? "order" : "orders"}
          </div>
        </div>

        {/* ERROR */}
        {error && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5">
            <p className="font-bold text-red-700">
              Unable to load your orders
            </p>

            <p className="mt-1 text-sm font-medium text-red-600">
              {error}
            </p>
          </div>
        )}

        {/* EMPTY */}
        {!error && orders.length === 0 && (
          <div className="rounded-3xl border border-gray-200 bg-white px-6 py-12 text-center shadow-sm sm:px-12 sm:py-16">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-3xl">
              🧾
            </div>

            <h2 className="mt-5 text-2xl font-black text-gray-950">
              No orders yet
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-600">
              Orders you place will appear here for the next 7 days.
            </p>

            <a
              href="/"
              className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-800 px-6 py-3 text-sm font-extrabold text-white transition hover:bg-emerald-900"
            >
              Browse menu <span className="ml-2" aria-hidden="true">→</span>
            </a>
          </div>
        )}

        {/* ORDERS */}
        <div className="space-y-6">
          {orders.map((order) => (
            <article
              key={order.id}
              className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition-shadow hover:shadow-md sm:rounded-3xl"
            >
              <details>
                <summary className="group flex cursor-pointer list-none items-center gap-3 p-4 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-700 sm:gap-4 sm:p-5">
                  <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-xl">
                    {order.type === "DELIVERY" ? "🚚" : order.type === "DINE_IN" ? "🍽️" : "🛍️"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-extrabold text-gray-950">Order #{order.orderNumber}</span>
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${getStatusTone(order.payment?.status === "PENDING" ? "PENDING" : order.status)}`}>
                        {order.payment?.status === "PENDING" ? "Payment pending" : getStatusLabel(order.status)}
                      </span>
                    </span>
                    <span className="mt-1 block truncate text-sm text-gray-600">
                      {order.outlet?.name || (order.type === "DELIVERY" ? "Delivery order" : "Qtoo order")} · {formatDate(order.createdAt)}
                    </span>
                    <span className="mt-1 block text-xs font-medium text-gray-500">
                      {order.type === "DELIVERY" ? "Delivery" : order.type === "DINE_IN" ? "Dine in" : "Pickup"} · {order.items.length} {order.items.length === 1 ? "item" : "items"}
                    </span>
                    <span className="mt-1 block text-xs font-bold text-orange-800">
                      Order for {order.customerName || customer?.name || "you"}{order.type === "DINE_IN" && order.guestCount ? ` · ${order.guestCount} ${order.guestCount === 1 ? "guest" : "guests"}` : ""}{order.type === "DINE_IN" && order.dineInTime ? ` · arrival ${order.dineInTime}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-lg font-black text-gray-950">₹{order.total}</span>
                    <span className="mt-1 block text-xs font-bold text-emerald-800 group-open:hidden">View details</span>
                    <span className="mt-1 hidden text-xs font-bold text-emerald-800 group-open:block">Hide details</span>
                  </span>
                </summary>

              <div className="space-y-5 border-t border-gray-100 p-4 sm:p-6">
                {/* SELF RECEIVE QUEUE */}
                {(order.type === "SELF_RECEIVE" || order.type === "DINE_IN") &&
                  order.payment?.status === "PAID" &&
                  order.queuePosition !== null &&
                  order.status !== "COMPLETED" &&
                  order.status !== "CANCELLED" && (
                    <div className="mt-5 overflow-hidden rounded-[24px] border border-orange-200 bg-gradient-to-r from-orange-500 to-red-500 p-5 text-white shadow-lg shadow-orange-200">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-xs font-black uppercase tracking-[0.18em] text-orange-100">
                            {order.type === "DINE_IN" ? "Dine In Queue" : "Self Receive Queue"}
                          </p>

                          <p className="mt-1 text-3xl font-black">
                            #{order.queueNumber}
                          </p>

                          <p className="mt-1 text-sm font-medium text-orange-50">
                            {order.queuePosition === 1
                              ? "You are next in line."
                              : `${order.queuePosition - 1} orders are ahead of you.`}
                          </p>
                        </div>

                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-3xl backdrop-blur-sm">
                          🎟️
                        </div>
                      </div>
                    </div>
                  )}

                {(order.type === "SELF_RECEIVE" || order.type === "DINE_IN") && (
                  <div className="rounded-xl border border-orange-100 bg-orange-50/70 px-4 py-3">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-orange-600">Order Number</p>
                    <p className="mt-1 font-black text-gray-950">{order.orderNumber}</p>
                  </div>
                )}

                {/* LIVE STATUS */}
                {order.payment?.status === "PAID" ? (
                  <div className="rounded-2xl border border-gray-100 bg-gray-50/70 p-4 sm:p-5">
                    <OrderProgress order={order} />
                  </div>
                ) : (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
                    <h3 className="font-black text-amber-900">{order.payment?.status === "FAILED" ? "Payment failed" : order.payment?.status === "REFUNDED" ? "Payment refunded" : "Payment pending"}</h3>
                    <p className="mt-1 text-sm text-amber-900/80">{order.payment?.status === "FAILED" ? "Payment was not completed, so this order has not been placed." : order.payment?.status === "REFUNDED" ? "This payment was refunded. Contact support if you need help." : "Complete your payment to place this order. The outlet will receive it after payment is confirmed."}</p>
                  </div>
                )}
                {(order.status === "COMPLETED" || (order.type === "DELIVERY" && order.status === "DELIVERED")) && order.payment?.status === "PAID" && (
                  <OrderRating orderId={order.id} initialStars={order.rating?.stars ?? null} />
                )}

                {/* ITEMS */}
                <div className="rounded-2xl border border-gray-100 bg-white p-4 sm:p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-lg font-black text-gray-950">
                      Your Items
                    </h3>

                    <span className="text-xs font-bold text-gray-400">
                      {order.items.length} item
                      {order.items.length !== 1 ? "s" : ""}
                    </span>
                  </div>

                  <div className="overflow-hidden rounded-2xl border border-gray-100 bg-gray-50/50">
                    {order.items.map((item, index) => (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-4 p-4 ${
                          index !== order.items.length - 1
                            ? "border-b border-gray-100"
                            : ""
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-lg">
                            🌯
                          </div>

                          <div className="min-w-0">
                            <p className="truncate font-extrabold text-gray-950">
                              {item.product.name}
                            </p>

                            <p className="mt-1 text-xs font-medium text-gray-500">
                              ₹{item.unitPrice} × {item.quantity}
                            </p>
                            {readOrderItemOptions(item.addOns).variant && <p className="mt-1 text-xs font-semibold text-gray-600">Size: {readOrderItemOptions(item.addOns).variant!.name}</p>}
                            {readOrderItemOptions(item.addOns).addOns.length > 0 && <p className="mt-1 text-xs font-semibold text-emerald-700">Extras: {readOrderItemOptions(item.addOns).addOns.map((addOn) => `${addOn.name} (+₹${addOn.price.toFixed(2)})`).join(", ")}</p>}
                          </div>
                        </div>

                        <p className="shrink-0 font-black text-gray-950">
                          ₹{item.totalPrice}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* BILL + ORDER INFO */}
                <div className="grid gap-4 lg:grid-cols-2">
                  {/* BILL */}
                  <div className="rounded-[24px] border border-orange-100 bg-orange-50/60 p-5">
                    <p className="text-xs font-black uppercase tracking-[0.16em] text-orange-500">
                      Bill Summary
                    </p>

                    <div className="mt-4 space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="font-medium text-gray-500">
                          Subtotal
                        </span>

                        <span className="font-bold text-gray-900">
                          ₹{order.subtotal}
                        </span>
                      </div>

                      {order.gstin && (
                        <>
                          <div className="flex justify-between">
                            <span className="font-medium text-gray-500">SGST</span>
                            <span className="font-bold text-gray-900">₹{order.sgstAmount.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-medium text-gray-500">CGST</span>
                            <span className="font-bold text-gray-900">₹{order.cgstAmount.toFixed(2)}</span>
                          </div>
                          <p className="text-xs text-gray-500">GSTIN: {order.gstin}</p>
                        </>
                      )}

                      <div className="flex justify-between">
                        <span className="font-medium text-gray-500">
                          Delivery
                        </span>

                        <span className="font-bold text-gray-900">
                          ₹{order.deliveryCharge}
                        </span>
                      </div>

                      <div className="border-t border-orange-200 pt-3">
                        <div className="flex items-center justify-between">
                          <span className="text-base font-black text-gray-950">
                            Total
                          </span>

                          <span className="text-2xl font-black text-orange-600">
                            ₹{order.total}
                          </span>
                        </div>
                        <p className={`mt-2 text-right text-sm font-bold ${order.payment?.status === "PAID" ? "text-green-700" : "text-amber-700"}`}>
                          {order.payment?.method === "ONLINE" ? "Cashfree payment" : "Previous UPI payment"}: {order.payment?.status ?? "Not recorded"}
                        </p>
                        {order.payment?.method === "ONLINE" && order.payment.status === "PENDING" && order.payment.gatewaySessionId && (
                          <div className="mt-3">
                            <CashfreePayButton paymentSessionId={order.payment.gatewaySessionId} mode={cashfreeMode} compact />
                            <p className="mt-2 text-right text-xs text-gray-500">Payment is confirmed automatically by Cashfree after verification.</p>
                          </div>
                        )}
                        {order.payment?.method === "UPI" && order.payment.status === "PENDING" && (
                          <p className="mt-2 text-right text-xs text-gray-500">This is a previous UPI order; it cannot be paid through the new Cashfree checkout.</p>
                        )}
                      </div>
                    </div>

                  </div>

                  {/* ORDER DETAILS */}
                  <div className="rounded-[24px] border border-gray-100 bg-gray-50 p-5">
                    <p className="text-xs font-black uppercase tracking-[0.16em] text-gray-400">
                      Order Details
                    </p>

                    <div className="mt-4 space-y-4">
                      <div>
                        <p className="text-xs font-bold text-gray-400">
                          Order Type
                        </p>

                        <p className="mt-1 font-extrabold text-gray-950">
                          {order.type === "DELIVERY" ? "🚚 Delivery" : order.type === "DINE_IN" ? "🍽️ Dine In" : "🏪 Self Receive"}
                        </p>
                      </div>

                      {order.deliveryAddress && (
                        <div>
                          <p className="text-xs font-bold text-gray-400">
                            Delivery Address
                          </p>

                          <p className="mt-1 text-sm font-semibold leading-5 text-gray-700">
                            📍 {order.deliveryAddress}
                          </p>
                        </div>
                      )}

                      {order.customizationNote && (
                        <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">
                          <p className="text-xs font-black uppercase tracking-wider text-orange-700">
                            Your food request
                          </p>
                          <p className="mt-2 whitespace-pre-wrap break-words text-sm font-semibold leading-5 text-gray-800">
                            {order.customizationNote}
                          </p>
                        </div>
                      )}

                      {(order.type === "SELF_RECEIVE" || order.type === "DINE_IN") && (
                        <div>
                          <p className="text-xs font-bold text-gray-400">
                            Collection
                          </p>

                          <p className="mt-1 text-sm font-extrabold text-gray-700">
                            {order.type === "DINE_IN" ? "🍽️ Dine in at " : "📍 Collect from "}{order.outlet?.name || "the selected outlet"}
                          </p>

                          {order.outlet && getOutletDirectionsUrl(order.outlet) && (
                            <a
                              href={getOutletDirectionsUrl(order.outlet)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group mt-4 flex w-full items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-left transition hover:border-blue-200 hover:bg-blue-50/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                            >
                              <span className="flex items-center gap-3">
                                <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 group-hover:bg-blue-100">
                                  <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M4 5.5 9 3l6 2.5L20 3v15.5L15 21l-6-2.5L4 21V5.5Z"/><path strokeLinecap="round" strokeLinejoin="round" d="M9 3v15.5M15 5.5V21M12 8.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Zm0 7s-3.5-3-3.5-5.5a3.5 3.5 0 1 1 7 0C15.5 12.5 12 15.5 12 15.5Z"/></svg>
                                </span>
                                <span>
                                  <span className="block text-sm font-extrabold text-gray-900">Open in Google Maps</span>
                                  <span className="mt-0.5 block text-xs font-medium text-gray-500">Get directions to the outlet</span>
                                </span>
                              </span>
                              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4 text-gray-400 transition group-hover:translate-x-0.5 group-hover:text-blue-700" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M14 4h6v6m0-6-9 9"/><path strokeLinecap="round" strokeLinejoin="round" d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/></svg>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              </details>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
