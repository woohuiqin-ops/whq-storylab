"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { markFinal, saveChapter } from "@/app/actions/chapters";
import { callCoach } from "@/lib/coach-client";
import { ChapterStatus } from "@/components/status";

type Props = {
  number: number;
  initialContent: string;
  status: string;
  summary: string;
  characters: string;
  target: number;
  isComic: boolean;
  review: string | null;
  comments: { id: string; body: string; date: string; author: string }[];
};

const COMIC_TEMPLATE = `Page 1
Panel 1: (What we see) 
CHARACTER: (What they say)

Panel 2: 
`;

export function ChapterEditor(p: Props) {
  const router = useRouter();
  const [content, setContent] = useState(p.initialContent || (p.isComic ? COMIC_TEMPLATE : ""));
  const [saveState, setSaveState] = useState<"saved" | "saving" | "unsaved" | "error">("saved");
  const [error, setError] = useState<string>();
  const [reviewing, startReview] = useTransition();
  const [finalising, startFinal] = useTransition();
  const last = useRef(content);
  const isFinal = p.status === "final";

  // Autosave two seconds after the student stops typing.
  useEffect(() => {
    if (content === last.current || isFinal) return;
    setSaveState("unsaved");
    const t = setTimeout(async () => {
      setSaveState("saving");
      const r = await saveChapter(p.number, content);
      if (r.error) {
        setSaveState("error");
        setError(r.error);
      } else {
        last.current = content;
        setSaveState("saved");
      }
    }, 2000);
    return () => clearTimeout(t);
  }, [content, p.number, isFinal]);

  const count = p.isComic
    ? (content.match(/^\s*panel\s+\d+/gim) ?? []).length
    : (content.trim().match(/\S+/g) ?? []).length;
  const unit = p.isComic ? "panels" : "words";
  const pct = Math.min(100, Math.round((count / Math.max(p.target, 1)) * 100));

  const [liveReview, setLiveReview] = useState<string | null>(null);

  function askReview() {
    setError(undefined);
    setLiveReview("");
    startReview(async () => {
      try {
        await callCoach({ kind: "review", number: p.number, content }, setLiveReview);
        last.current = content;
        setSaveState("saved");
        router.refresh();
      } catch (e) {
        setLiveReview(null);
        setError(e instanceof Error ? e.message : "The AI coach is not available right now.");
      }
    });
  }
  const shownReview = reviewing || liveReview ? liveReview : p.review;

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-2">
            <ChapterStatus status={p.status} />
            <span className="text-stone-500">
              {saveState === "saved" && "All changes saved"}
              {saveState === "saving" && "Saving…"}
              {saveState === "unsaved" && "Typing…"}
              {saveState === "error" && "Not saved"}
            </span>
          </span>
          <span className="text-stone-600">
            {count} / {p.target} {unit}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-stone-200">
          <div className="h-full bg-indigo-500 transition-all" style={{ width: `${pct}%` }} />
        </div>
        <textarea
          className="input min-h-[60vh] font-serif text-base leading-relaxed"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          readOnly={isFinal}
          placeholder={p.isComic ? "Write your panel script here…" : "Start writing your chapter here…"}
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex flex-wrap gap-3">
          {!isFinal && (
            <button className="btn" onClick={askReview} disabled={reviewing}>
              {reviewing ? "The coach is reading your chapter…" : p.review ? "Ask for a new review" : "Submit and get AI review"}
            </button>
          )}
          {p.review && (
            <button
              className="btn-secondary"
              disabled={finalising}
              onClick={() => startFinal(async () => { await markFinal(p.number, !isFinal); router.refresh(); })}
            >
              {isFinal ? "Reopen chapter for editing" : "Mark chapter as final"}
            </button>
          )}
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <div className="card text-sm">
          <h2 className="font-semibold">Your plan for this chapter</h2>
          <p className="mt-1 text-stone-700">{p.summary || "No outline line for this chapter."}</p>
          <details className="mt-2">
            <summary className="cursor-pointer text-indigo-700">Characters</summary>
            <p className="mt-1 whitespace-pre-wrap text-stone-700">{p.characters}</p>
          </details>
        </div>
        <div className="card text-sm">
          <h2 className="font-semibold">AI coach review</h2>
          {reviewing && !shownReview && <p className="mt-2 animate-pulse text-stone-500">The coach is reading your chapter…</p>}
          {shownReview ? (
            <div className="mt-2 whitespace-pre-wrap leading-relaxed">{shownReview}</div>
          ) : reviewing ? null : (
            <p className="mt-1 text-stone-600">Submit your chapter to get feedback. You can revise and ask again as often as you like.</p>
          )}
        </div>
        {p.comments.length > 0 && (
          <div className="card text-sm">
            <h2 className="font-semibold">Teacher comments</h2>
            {p.comments.map((c) => (
              <div key={c.id} className="mt-2 rounded-lg bg-stone-50 p-3">
                <p className="whitespace-pre-wrap">{c.body}</p>
                <p className="mt-1 text-xs text-stone-500">{c.author} · {c.date}</p>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
