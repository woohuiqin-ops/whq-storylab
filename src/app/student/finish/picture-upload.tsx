"use client";

/* eslint-disable @next/next/no-img-element -- previews of signed Storage links */
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { removeImage, uploadImage } from "@/app/actions/finish";

/** Shrinks a photo in the browser so phone pictures upload quickly (longest side 1600px, JPEG). */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read that picture."))), "image/jpeg", 0.85),
  );
}

type Props = { target: string; label: string; url?: string; editable: boolean; tall?: boolean };

export function PictureUpload({ target, label, url, editable, tall }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [busy, start] = useTransition();

  function onPick(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    start(async () => {
      try {
        const blob = await shrink(file);
        const form = new FormData();
        form.set("target", target);
        form.set("file", new File([blob], "picture.jpg", { type: "image/jpeg" }));
        const r = await uploadImage(form);
        if (r.error) setError(r.error);
        else router.refresh();
      } catch {
        setError("Could not read that picture. Try a JPG or PNG.");
      }
      if (input.current) input.current.value = "";
    });
  }

  function onRemove() {
    start(async () => {
      const r = await removeImage(target);
      if (r.error) setError(r.error);
      else router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-3 rounded-lg border border-stone-200 p-2">
      <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded bg-stone-100 ${tall ? "h-20 w-14" : "h-14 w-20"}`}>
        {url ? <img src={url} alt={label} className="h-full w-full object-cover" /> : <span className="text-xl text-stone-400">🖼️</span>}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{label}</p>
        {error && <p className="text-xs text-red-600">{error}</p>}
        {busy && <p className="text-xs text-stone-500">Working…</p>}
      </div>
      {editable && (
        <div className="flex shrink-0 gap-2">
          <input ref={input} type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => onPick(e.target.files?.[0])} />
          <button type="button" className="btn-secondary !px-3 !py-1 text-xs" disabled={busy} onClick={() => input.current?.click()}>
            {url ? "Change" : "Upload"}
          </button>
          {url && (
            <button type="button" className="text-xs text-red-700 hover:underline" disabled={busy} onClick={onRemove}>
              Remove
            </button>
          )}
        </div>
      )}
    </div>
  );
}
