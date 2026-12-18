"use client";

/* eslint-disable @next/next/no-img-element -- previews of signed Storage links */
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { moveImage, removeImage, uploadImage } from "@/app/actions/finish";
import { PromptHelper } from "./prompt-helper";
import { shrinkImage } from "./shrink-image";

type Props = {
  number: number;
  summary: string;
  pictures: { path: string; url?: string }[];
  editable: boolean;
  isComic: boolean;
};

export function ChapterPictures({ number, summary, pictures, editable, isComic }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [busy, start] = useTransition();

  function run(fn: () => Promise<{ error?: string }>) {
    setError(undefined);
    start(async () => {
      const r = await fn();
      if (r.error) setError(r.error);
      else router.refresh();
    });
  }

  function onPick(files: FileList | null) {
    if (!files?.length) return;
    setError(undefined);
    start(async () => {
      // Upload in order, one at a time, so the pages keep the order chosen.
      for (const file of Array.from(files)) {
        try {
          const blob = await shrinkImage(file);
          const form = new FormData();
          form.set("target", String(number));
          form.set("file", new File([blob], "picture.jpg", { type: "image/jpeg" }));
          const r = await uploadImage(form);
          if (r.error) {
            setError(r.error);
            break;
          }
        } catch {
          setError("Could not read that picture. Try a JPG or PNG.");
          break;
        }
      }
      if (input.current) input.current.value = "";
      router.refresh();
    });
  }

  return (
    <div className="space-y-2 rounded-lg border border-stone-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          <strong className="text-navy-700">Chapter {number}</strong>
          {summary && <span className="text-stone-600"> · {summary}</span>}
        </p>
        {editable && (
          <>
            <input ref={input} type="file" accept="image/png,image/jpeg" multiple className="hidden" onChange={(e) => onPick(e.target.files)} />
            <button type="button" className="btn-secondary !px-3 !py-1 text-xs" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? "Working…" : isComic ? "Add comic pages" : "Add picture"}
            </button>
          </>
        )}
      </div>
      {pictures.length > 0 && (
        <ol className="flex flex-wrap gap-2">
          {pictures.map((p, i) => (
            <li key={p.path} className="w-24 text-center text-xs">
              <div className="flex h-28 items-center justify-center overflow-hidden rounded bg-stone-100">
                {p.url ? <img src={p.url} alt={`Picture ${i + 1}`} className="h-full w-full object-cover" /> : "🖼️"}
              </div>
              <span className="text-stone-500">{i + 1}</span>
              {editable && (
                <span className="ml-1 inline-flex gap-1">
                  <button type="button" aria-label="Move earlier" disabled={busy || i === 0} onClick={() => run(() => moveImage(number, p.path, -1))} className="disabled:opacity-30">←</button>
                  <button type="button" aria-label="Move later" disabled={busy || i === pictures.length - 1} onClick={() => run(() => moveImage(number, p.path, 1))} className="disabled:opacity-30">→</button>
                  <button type="button" aria-label="Remove" disabled={busy} onClick={() => run(() => removeImage(String(number), p.path))} className="text-red-700">✕</button>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
      {editable && (
        <PromptHelper target={String(number)} label={isComic ? "✨ Panel prompts for this chapter" : "✨ Illustration prompts for this chapter"} />
      )}
    </div>
  );
}
