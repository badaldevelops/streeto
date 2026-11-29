"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";

type Ticket = {
  id: string; ticketNumber: string; subject: string; description: string; category: string;
  status: string; resolution: string | null; createdAt: string; updatedAt: string;
  order: { orderNumber: string } | null;
  comments: { id: string; body: string; createdAt: string; author: { name: string } }[];
};

const statusLabel: Record<string, string> = { OPEN: "Received", IN_PROGRESS: "In progress", WAITING: "Waiting for information", ESCALATED: "Escalated", RESOLVED: "Resolved", CLOSED: "Closed" };

export default function CustomerSupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [orders, setOrders] = useState<{ id: string; orderNumber: string; status: string }[]>([]);
  const [category, setCategory] = useState("ORDER");
  const [orderId, setOrderId] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signedIn, setSignedIn] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const [ticketResponse, orderResponse] = await Promise.all([
        fetch("/api/support", { cache: "no-store" }),
        fetch("/api/my-orders", { cache: "no-store" }),
      ]);
      const ticketData = await ticketResponse.json();
      if (ticketResponse.status === 401) { setSignedIn(false); return; }
      if (!ticketResponse.ok) throw new Error(ticketData.error || "Support requests could not be loaded.");
      setTickets(ticketData.tickets || []);
      if (orderResponse.ok) {
        const orderData = await orderResponse.json();
        setOrders((orderData.orders || []).map((order: { id: string; orderNumber: string; status: string }) => ({ id: order.id, orderNumber: order.orderNumber, status: order.status })));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Support requests could not be loaded.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, orderId, subject, description }) });
      const data = await response.json();
      if (response.status === 401) { setSignedIn(false); return; }
      if (!response.ok) throw new Error(data.error || "Your request could not be sent.");
      setSubject(""); setDescription(""); setOrderId("");
      setNotice(`Request ${data.ticket.ticketNumber} sent. You can track updates below.`);
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Your request could not be sent."); }
    finally { setSaving(false); }
  }

  return <main className="min-h-screen bg-[#fffaf5] px-4 py-6 pb-24 text-gray-900 sm:px-6 sm:py-10">
    <div className="mx-auto max-w-5xl">
      <Link href="/" className="text-sm font-bold text-orange-700 hover:text-orange-900">← Back to Qtoo</Link>
      <header className="mt-5 overflow-hidden rounded-[28px] bg-gradient-to-br from-gray-950 via-gray-900 to-orange-950 px-6 py-8 text-white shadow-xl sm:px-9 sm:py-10">
        <p className="text-xs font-extrabold uppercase tracking-[.2em] text-orange-200">Qtoo customer care</p>
        <h1 className="mt-2 text-3xl font-black sm:text-4xl">How can we help?</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-white/75">Send us an order, payment or account question. Your request and replies will stay together here.</p>
        <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold"><a className="rounded-full border border-white/20 bg-white/10 px-3 py-2 hover:bg-white/15" href="mailto:info@qtoo.com">Email support</a><Link className="rounded-full border border-white/20 bg-white/10 px-3 py-2 hover:bg-white/15" href="/refunds">Cancellation & refunds</Link><Link className="rounded-full border border-white/20 bg-white/10 px-3 py-2 hover:bg-white/15" href="/my-orders">My orders</Link></div>
      </header>

      {!signedIn ? <section className="mt-5 rounded-2xl border border-orange-100 bg-white p-6 text-center shadow-sm"><div className="text-3xl">🔐</div><h2 className="mt-2 text-lg font-black">Sign in to contact support</h2><p className="mt-1 text-sm text-gray-500">We use your account to connect your request with your orders and show replies.</p><Link href="/login?next=%2Fsupport" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-orange-600 px-5 text-sm font-extrabold text-white">Sign in</Link></section> : <div className="mt-5 grid gap-5 lg:grid-cols-[.9fr_1.1fr] lg:items-start">
        <section className="rounded-2xl border border-orange-100 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-extrabold uppercase tracking-widest text-orange-600">Support request</p><h2 className="mt-1 text-xl font-black">Tell us what happened</h2></div><span className="rounded-xl bg-orange-50 p-2.5 text-xl">✉️</span></div>
          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}{notice && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{notice}</p>}
          <form onSubmit={submit} className="mt-5 grid gap-4">
            <label className="grid gap-1.5 text-sm font-bold text-gray-700">What do you need help with?
              <select value={category} onChange={(event) => setCategory(event.target.value)} className="min-h-11 rounded-xl border border-gray-200 bg-white px-3 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"><option value="ORDER">An order</option><option value="PAYMENT">Payment</option><option value="REFUND">Cancellation or refund</option><option value="ACCOUNT">My account</option><option value="OTHER">Something else</option></select>
            </label>
            {category !== "ACCOUNT" && <label className="grid gap-1.5 text-sm font-bold text-gray-700">Related order <span className="text-xs font-medium text-gray-400">Optional, but helps us resolve it faster</span>
              <select value={orderId} onChange={(event) => setOrderId(event.target.value)} className="min-h-11 rounded-xl border border-gray-200 bg-white px-3 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"><option value="">Choose an order (optional)</option>{orders.map((order) => <option key={order.id} value={order.id}>#{order.orderNumber} · {order.status.replaceAll("_", " ")}</option>)}</select>
            </label>}
            <label className="grid gap-1.5 text-sm font-bold text-gray-700">Subject<input required minLength={4} maxLength={180} value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="For example, an item was missing" className="min-h-11 rounded-xl border border-gray-200 px-3 font-normal outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100" /></label>
            <label className="grid gap-1.5 text-sm font-bold text-gray-700">Details<textarea required minLength={10} maxLength={4000} rows={5} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Share the details so our team can help…" className="resize-y rounded-xl border border-gray-200 px-3 py-3 font-normal outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100" /><span className="text-right text-xs font-medium text-gray-400">{description.length}/4000</span></label>
            <button disabled={saving} className="min-h-12 rounded-xl bg-gradient-to-r from-orange-500 to-red-500 px-5 text-sm font-extrabold text-white shadow-sm disabled:opacity-60">{saving ? "Sending request…" : "Send support request"}</button>
            <p className="text-center text-xs leading-5 text-gray-400">Please do not include passwords, OTPs or full card details.</p>
          </form>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-extrabold uppercase tracking-widest text-gray-400">Your history</p><h2 className="mt-1 text-xl font-black">Support requests</h2></div><button type="button" onClick={() => void load()} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50">Refresh</button></div>
          {loading ? <p className="py-10 text-center text-sm text-gray-500">Loading your requests…</p> : tickets.length === 0 ? <div className="py-10 text-center"><div className="text-3xl">🧾</div><p className="mt-2 text-sm font-bold text-gray-700">No requests yet</p><p className="mt-1 text-xs text-gray-400">When you contact us, updates will appear here.</p></div> : <div className="mt-4 grid gap-3">{tickets.map((ticket) => <article key={ticket.id} className="rounded-2xl border border-gray-100 bg-gray-50/70 p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400">{ticket.ticketNumber} · {ticket.category.replaceAll("_", " ")}</p><h3 className="mt-1 font-extrabold text-gray-900">{ticket.subject}</h3></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${ticket.status === "RESOLVED" || ticket.status === "CLOSED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{statusLabel[ticket.status] || ticket.status}</span></div>{ticket.order && <p className="mt-2 text-xs font-semibold text-gray-500">Order #{ticket.order.orderNumber}</p>}<p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-600">{ticket.description}</p><p className="mt-2 text-[10px] font-medium text-gray-400">Sent {new Date(ticket.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>{ticket.resolution && <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm leading-6 text-emerald-900"><b>Resolution:</b> {ticket.resolution}</div>}{ticket.comments.length > 0 && <div className="mt-3 grid gap-2 border-t border-gray-200 pt-3">{ticket.comments.map((comment) => <div key={comment.id} className="rounded-xl bg-white p-3"><p className="text-xs font-extrabold text-orange-800">Qtoo support</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-gray-700">{comment.body}</p><p className="mt-1 text-[10px] text-gray-400">{new Date(comment.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p></div>)}</div>}</article>)}</div>}
        </section>
      </div>}
      <div className="mt-5 text-center text-xs text-gray-400">Need help by email? <a href="mailto:info@qtoo.com" className="font-bold text-orange-700">info@qtoo.com</a></div>
    </div>
  </main>;
}
