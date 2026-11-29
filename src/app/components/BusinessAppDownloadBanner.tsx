"use client";

import { useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";

const subscribe = () => () => undefined;

export default function BusinessAppDownloadBanner() {
  const isNative = useSyncExternalStore(
    subscribe,
    () => Capacitor.isNativePlatform(),
    () => false,
  );

  if (isNative) return null;

  return (
    <header className="relative z-50 border-b border-emerald-900/20 bg-[#123d31] text-white">
      <div className="mx-auto flex min-h-14 max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <p className="text-sm font-semibold sm:text-base">Qtoo Business app is available for Android</p>
        <a
          href="/downloads/qtoo-business.apk"
          download
          className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg bg-white px-4 py-2 text-sm font-extrabold text-[#123d31] transition hover:bg-emerald-50"
        >
          Download App
        </a>
      </div>
    </header>
  );
}
