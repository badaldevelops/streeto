import type { Metadata } from "next";
import Link from "next/link";
import NativeBusinessAppRedirect from "@/app/components/NativeBusinessAppRedirect";

export const metadata: Metadata = {
  title: "Qtoo Business for Android",
  description: "Download Qtoo Business for Android to manage your store and receive new order alerts.",
};

export default function BusinessAppDownloadPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f8f4] text-slate-950">
      <NativeBusinessAppRedirect />
      <header className="border-b border-emerald-950/10 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <a href="https://qtoo.in" aria-label="Qtoo home" className="flex items-center gap-3">
            <img src="/icon-business.png" alt="" className="h-11 w-11 rounded-xl" />
            <span className="text-lg font-black tracking-tight">Qtoo <span className="text-emerald-800">Business</span></span>
          </a>
          <a href="/downloads/qtoo-business.apk" download className="rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-800">Download app</a>
        </div>
      </header>

      <section className="relative isolate overflow-hidden bg-[#103d31] text-white">
        <div className="absolute -right-28 -top-32 -z-10 h-96 w-96 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="absolute -bottom-44 left-1/3 -z-10 h-96 w-96 rounded-full bg-lime-300/10 blur-3xl" />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.2fr_0.8fr] lg:gap-16">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-100"><span className="h-2 w-2 rounded-full bg-lime-300" /> Built for Qtoo business owners</span>
            <h1 className="mt-6 max-w-3xl text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">Your business, orders and team—<span className="text-lime-300">in one app.</span></h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-emerald-50/85 sm:text-lg sm:leading-8">Manage your Qtoo outlet from your Android phone. Sign in with your existing Business account and keep orders moving wherever you are.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a href="/downloads/qtoo-business.apk" download className="inline-flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-lime-300 px-7 py-4 text-base font-black text-emerald-950 shadow-lg shadow-black/15 transition hover:-translate-y-0.5 hover:bg-lime-200"><span aria-hidden="true">⬇</span> Download Android app</a>
              <span className="inline-flex min-h-14 items-center justify-center rounded-2xl border border-white/20 bg-white/5 px-6 py-4 text-sm font-bold text-white/85">For Android phones</span>
            </div>
            <p className="mt-4 text-xs font-medium text-emerald-100/70">APK download • Existing account • Order notifications</p>
          </div>
          <div className="mx-auto w-full max-w-sm rounded-[2rem] border border-white/20 bg-white/10 p-3 shadow-2xl shadow-black/25 backdrop-blur">
            <div className="rounded-[1.5rem] bg-[#f7f8f4] p-5 text-slate-900">
              <div className="flex items-center gap-3 border-b border-slate-200 pb-4"><img src="/icon-business.png" alt="Qtoo Business app icon" className="h-12 w-12 rounded-xl" /><div><p className="text-sm font-black">Qtoo Business</p><p className="mt-0.5 text-xs font-semibold text-slate-500">Your outlet companion</p></div><span className="ml-auto rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800">ANDROID</span></div>
              <div className="mt-4 rounded-2xl bg-white p-4 shadow-sm"><div className="flex items-center justify-between"><p className="text-xs font-bold text-slate-500">ORDERS</p><span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">Live updates</span></div><p className="mt-3 text-2xl font-black">Stay on top of every order</p><p className="mt-2 text-sm leading-6 text-slate-600">Review orders, update progress and manage your outlet from your phone.</p></div>
              <div className="mt-3 grid grid-cols-2 gap-3"><div className="rounded-2xl bg-white p-3"><span className="text-xl">🔔</span><p className="mt-2 text-xs font-extrabold">Order alerts</p></div><div className="rounded-2xl bg-white p-3"><span className="text-xl">🏪</span><p className="mt-2 text-xs font-extrabold">Outlet tools</p></div></div>
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-8 sm:py-20">
        <div className="max-w-2xl"><p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-800">Quick setup</p><h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">How it works</h2><p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">Get the app installed and connected to your existing Qtoo business in a few simple steps.</p></div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[{ number: "01", title: "Download the APK", text: "Tap the download button on your Android phone and open the downloaded file." }, { number: "02", title: "Install Qtoo Business", text: "If Android asks, allow installation from this source, then finish installing the app." }, { number: "03", title: "Sign in and get started", text: "Use your existing Business login. Allow notifications to receive new order alerts." }].map((step) => <article key={step.number} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-sm font-black text-emerald-900">{step.number}</span><h3 className="mt-5 text-lg font-black">{step.title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{step.text}</p></article>)}
        </div>
      </section>

      <section className="border-y border-emerald-950/10 bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-8 md:grid-cols-2 md:items-center">
          <div><p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-800">Made for daily operations</p><h2 className="mt-3 text-3xl font-black tracking-tight">The tools you need, inside the app</h2><p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">Keep your menu, orders and outlet activity together. The business workspace is designed for the app, so this page stays focused on download and setup.</p></div>
          <div className="grid grid-cols-2 gap-3">{[{ icon: "🧾", title: "Manage orders" }, { icon: "🔔", title: "Order notifications" }, { icon: "🍽️", title: "Update your menu" }, { icon: "🏪", title: "Manage outlets" }].map((item) => <div key={item.title} className="rounded-2xl border border-slate-200 bg-[#f7f8f4] p-4"><span className="text-2xl">{item.icon}</span><p className="mt-3 text-sm font-extrabold">{item.title}</p></div>)}</div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-8">
        <div className="flex flex-col gap-5 rounded-3xl bg-emerald-900 p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-9"><div><h2 className="text-2xl font-black">Ready to manage your outlet?</h2><p className="mt-2 text-sm text-emerald-100">Download Qtoo Business and sign in with your existing account.</p></div><a href="/downloads/qtoo-business.apk" download className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl bg-lime-300 px-5 py-3 text-sm font-black text-emerald-950 hover:bg-lime-200">Download the app</a></div>
        <p className="mt-5 text-xs leading-5 text-slate-500">Order notifications need Android notification permission and Google Play services. Battery restrictions may delay alerts; Android Force Stop or disabled notifications can stop delivery.</p>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-8"><p className="font-bold text-slate-600">© {new Date().getFullYear()} Qtoo Business</p><nav aria-label="Business app information" className="flex flex-wrap gap-x-5 gap-y-2 font-semibold text-emerald-900"><Link href="/privacy" className="hover:underline">Privacy policy</Link><Link href="/terms" className="hover:underline">Terms</Link><Link href="/support" className="hover:underline">Help & support</Link></nav></div>
      </footer>
    </main>
  );
}
