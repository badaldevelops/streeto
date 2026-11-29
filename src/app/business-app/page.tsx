import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Qtoo Business for Android",
  description: "Download Qtoo Business for Android to manage your store and receive new order alerts.",
};

export default function BusinessAppDownloadPage() {
  return (
    <main className="min-h-screen bg-[#fffaf5] px-4 py-10 text-gray-900 sm:px-6 sm:py-16">
      <section className="mx-auto max-w-2xl rounded-3xl border border-orange-100 bg-white p-6 shadow-xl sm:p-10">
        <Link href="/" className="text-sm font-extrabold text-orange-700">← Qtoo</Link>
        <p className="mt-8 text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Qtoo Business</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Manage your store on Android</h1>
        <p className="mt-4 text-base leading-7 text-gray-600">Use your existing Business account to manage orders, products, outlets, and your delivery team. Allow notifications to receive new paid order alerts with the Qtoo bell sound.</p>
        <a
          href="/downloads/qtoo-business.apk"
          className="mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-emerald-800 px-5 py-3 text-base font-extrabold text-white shadow-sm transition hover:bg-emerald-900 sm:w-auto"
          download
        >
          Download Qtoo Business APK
        </a>
        <div className="mt-8 rounded-2xl bg-orange-50 p-5 text-sm leading-6 text-orange-950">
          <h2 className="font-black">Install instructions</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Download the APK on your Android phone.</li>
            <li>Open the downloaded file and allow installation when Android asks.</li>
            <li>Sign in with your existing Qtoo Business login and enable order notifications.</li>
          </ol>
        </div>
        <p className="mt-5 text-xs leading-5 text-gray-500">Notifications require Google Play services and Android notification permission. Some phones may delay alerts when battery restrictions are enabled. Android Force Stop and disabled notifications can stop delivery.</p>
      </section>
    </main>
  );
}
