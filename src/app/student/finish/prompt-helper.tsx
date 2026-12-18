"use client";

import { useState } from "react";
import { callCoach } from "@/lib/coach-client";

/** Asks the AI coach for prompts the student can paste into an image tool. */
export function PromptHelper({ target, label }: { target: string; label: string }) {
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function ask() {
    setBusy(true);
    setCopied(false);
    setText("");
    try {
      await callCoach({ kind: "image_prompts", target }, setText);
    } catch (e) {
      setText(e instanceof Error ? e.message : "The AI coach is not available right now.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
  }

  return (
    <div>
      <button type="button" className="text-xs font-semibold text-gold-600 hover:underline disabled:opacity-50" onClick={ask} disabled={busy}>
        {busy ? "Writing prompts…" : text ? "✨ Write new prompts" : label}
      </button>
      {text !== null && (
        <div className="mt-2 rounded-lg bg-navy-50 p-3 text-sm">
          {busy && !text && <p className="animate-pulse text-stone-500">Reading your story…</p>}
          <div className="whitespace-pre-wrap leading-relaxed">{text}</div>
          {!busy && text && (
            <button type="button" className="mt-2 text-xs font-semibold text-navy-700 underline" onClick={copy}>
              {copied ? "Copied!" : "Copy all"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
