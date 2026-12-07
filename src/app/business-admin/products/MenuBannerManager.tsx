"use client";

import { useRef, useState } from "react";

type Props = {
  companyId: string;
  initialUpdatedAt: string | null;
  onUpdated: (updatedAt: string | null) => void;
};

const MAX_UPLOAD_BYTES = 380 * 1024;

function canvasBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
}

async function optimizeImage(file: File) {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Choose an image smaller than 8 MB.");

  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1280 / bitmap.width, 720 / bitmap.height);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const shrink = Math.pow(0.82, attempt);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale * shrink));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale * shrink));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser cannot resize the image.");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await canvasBlob(canvas, Math.max(0.48, 0.8 - attempt * 0.07));
      if (blob && blob.size <= MAX_UPLOAD_BYTES) {
        const extension = blob.type === "image/webp" ? "webp" : "jpg";
        return new File([blob], `qtoo-menu-banner.${extension}`, { type: blob.type });
      }
    }
  } finally {
    bitmap.close();
  }
  throw new Error("This image could not be reduced below 380 KB. Try a smaller image.");
}

export default function MenuBannerManager({ companyId, initialUpdatedAt, onUpdated }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function upload(file?: File) {
    if (!file) return;
    setSaving(true);
    setError("");
    try {
      const optimized = await optimizeImage(file);
      const form = new FormData();
      form.set("image", optimized);
      const response = await fetch("/api/business-admin/menu-banner", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to upload the menu image.");
      setUpdatedAt(result.updatedAt);
      onUpdated(result.updatedAt);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to upload the menu image.");
    } finally {
      setSaving(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function removeImage() {
    if (!window.confirm("Remove the customer menu banner?")) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/business-admin/menu-banner", { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to remove the menu image.");
      setUpdatedAt(null);
      onUpdated(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to remove the menu image.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mb-6 rounded-3xl border border-orange-100 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-orange-600">Customer menu</p>
          <h2 className="mt-1 text-xl font-black text-gray-900">Menu banner image</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-600">One image appears above your menu. Uploading another image replaces the current one.</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-label="Choose a menu banner image"
            onChange={(event) => void upload(event.target.files?.[0])}
          />
          <button type="button" onClick={() => inputRef.current?.click()} disabled={saving} className="rounded-xl bg-gradient-to-r from-orange-600 to-red-500 px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60">
            {saving ? "Saving image…" : updatedAt ? "Replace image" : "Upload image"}
          </button>
          {updatedAt && <button type="button" onClick={() => void removeImage()} disabled={saving} className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-60">Remove</button>}
        </div>
      </div>

      {updatedAt && <img src={`/api/business-menu-banner/${encodeURIComponent(companyId)}?v=${encodeURIComponent(updatedAt)}`} alt="Your customer menu banner preview" className="mt-4 aspect-[16/6] max-h-64 w-full rounded-2xl bg-orange-50 object-cover" />}
      <p className="mt-3 text-xs text-gray-500">JPG, PNG or WebP. Qtoo resizes the image and keeps it under 380 KB.</p>
      {error && <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
    </section>
  );
}
