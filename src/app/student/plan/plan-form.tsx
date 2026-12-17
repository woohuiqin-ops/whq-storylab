"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { savePlan } from "@/app/actions/student";
import { callCoach } from "@/lib/coach-client";
import type { Plan, PlanField } from "@/lib/plan";

const FIELDS: { key: Exclude<PlanField, "outline">; label: string; hint: string; rows: number }[] = [
  { key: "title", label: "Title", hint: "A working title is fine. You can change it later.", rows: 1 },
  { key: "plot", label: "Plot", hint: "What happens at the beginning, in the middle and at the end?", rows: 6 },
  { key: "characters", label: "Characters", hint: "For each main character: name, role, appearance, personality and what they want.", rows: 6 },
  { key: "settings", label: "Settings", hint: "Where and when does your story happen?", rows: 4 },
];

export function PlanForm({ initial, editable }: { initial: Plan; editable: boolean }) {
  const router = useRouter();
  const [plan, setPlan] = useState<Plan>(initial);
  const [ideas, setIdeas] = useState<{ field: PlanField; text: string } | null>(null);
  const [asking, setAsking] = useState<PlanField | null>(null);
  const [message, setMessage] = useState<{ error?: string; ok?: string }>({});
  const [saving, startSaving] = useTransition();

  const set = <K extends keyof Plan>(key: K, value: Plan[K]) => setPlan((p) => ({ ...p, [key]: value }));
  const isComic = plan.format === "comic";

  const setCount = (n: number) => {
    const count = Math.min(Math.max(n || 1, 1), 60);
    setPlan((p) => ({
      ...p,
      chapter_count: count,
      outline: Array.from({ length: count }, (_, i) => p.outline[i] ?? ""),
    }));
  };

  async function ask(field: PlanField) {
    setAsking(field);
    setIdeas(null);
    try {
      await callCoach({ kind: "idea", field, plan }, (text) => setIdeas({ field, text }));
    } catch (e) {
      setIdeas({ field, text: e instanceof Error ? e.message : "The AI coach is not available right now." });
    } finally {
      setAsking(null);
    }
  }

  function useOutlineIdeas() {
    if (!ideas || ideas.field !== "outline") return;
    const lines = [...ideas.text.matchAll(/Chapter\s+(\d+)\s*[:.\-–]\s*(.+)/gi)];
    if (!lines.length) return;
    setPlan((p) => {
      const outline = [...p.outline];
      for (const [, n, text] of lines) {
        const i = Number(n) - 1;
        if (i >= 0 && i < outline.length) outline[i] = text.replace(/\*+/g, "").trim();
      }
      return { ...p, outline };
    });
  }

  function save(submit: boolean) {
    setMessage({});
    startSaving(async () => {
      const result = await savePlan(plan, submit);
      if (result.error) setMessage({ error: result.error });
      else {
        setMessage({ ok: submit ? "Sent to your teacher!" : "Saved." });
        router.refresh();
      }
    });
  }

  const askButton = (field: PlanField) =>
    editable && (
      <button type="button" className="text-xs font-semibold text-indigo-700 hover:underline disabled:opacity-50" onClick={() => ask(field)} disabled={asking !== null}>
        {asking === field ? "Thinking…" : "✨ Get AI ideas"}
      </button>
    );

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        {!editable && (
          <p className="rounded-lg bg-sky-50 p-3 text-sm text-sky-900">
            This plan has been sent to your teacher, so it can&apos;t be changed here.
          </p>
        )}
        <fieldset disabled={!editable} className="card space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="label">Format</span>
              <div className="flex gap-2">
                {(["novel", "comic"] as const).map((f) => (
                  <button key={f} type="button" onClick={() => set("format", f)} className={plan.format === f ? "btn" : "btn-secondary"}>
                    {f === "novel" ? "Book / novel" : "Comic"}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="label" htmlFor="genre">Genre</label>
              <input id="genre" className="input" placeholder="Fantasy, mystery, adventure…" value={plan.genre} onChange={(e) => set("genre", e.target.value)} />
            </div>
          </div>

          {FIELDS.map((f) => (
            <div key={f.key}>
              <div className="flex items-center justify-between">
                <label className="label" htmlFor={f.key}>{f.label}</label>
                {askButton(f.key)}
              </div>
              {f.rows === 1 ? (
                <input id={f.key} className="input" value={plan[f.key]} onChange={(e) => set(f.key, e.target.value)} />
              ) : (
                <textarea id={f.key} className="input" rows={f.rows} value={plan[f.key]} onChange={(e) => set(f.key, e.target.value)} />
              )}
              <p className="mt-1 text-xs text-stone-500">{f.hint}</p>
            </div>
          ))}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="count">Number of chapters</label>
              <input id="count" type="number" min={1} max={60} className="input" value={plan.chapter_count} onChange={(e) => setCount(Number(e.target.value))} />
            </div>
            <div>
              <label className="label" htmlFor="target">{isComic ? "Panels per chapter" : "Words per chapter"}</label>
              <input id="target" type="number" min={1} className="input" value={plan.target_length} onChange={(e) => set("target_length", Number(e.target.value))} />
            </div>
            <div>
              <label className="label" htmlFor="start">Start date</label>
              <input id="start" type="date" className="input" value={plan.start_date ?? ""} onChange={(e) => set("start_date", e.target.value || null)} />
              <p className="mt-1 text-xs text-stone-500">Chapter 1 is due a week after this.</p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="label">Chapter outline (one line each)</span>
              {askButton("outline")}
            </div>
            <ol className="space-y-2">
              {plan.outline.map((line, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="w-20 shrink-0 text-sm text-stone-500">Chapter {i + 1}</span>
                  <input
                    className="input"
                    value={line}
                    onChange={(e) => setPlan((p) => ({ ...p, outline: p.outline.map((l, j) => (j === i ? e.target.value : l)) }))}
                  />
                </li>
              ))}
            </ol>
          </div>
        </fieldset>

        {editable && (
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-secondary" onClick={() => save(false)} disabled={saving}>Save draft</button>
            <button className="btn" onClick={() => save(true)} disabled={saving}>Send plan to my teacher</button>
            {message.error && <span className="text-sm text-red-600">{message.error}</span>}
            {message.ok && <span className="text-sm text-emerald-700">{message.ok}</span>}
          </div>
        )}
      </div>

      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="card">
          <h2 className="font-semibold">AI writing coach</h2>
          {!ideas && !asking && (
            <p className="mt-2 text-sm text-stone-600">
              Click <strong>✨ Get AI ideas</strong> next to any part of your plan. The coach gives ideas; you decide what to use.
            </p>
          )}
          {asking && !ideas?.text && <p className="mt-2 animate-pulse text-sm text-stone-500">Thinking about your {asking}…</p>}
          {ideas && ideas.text && (
            <>
              <p className="mt-1 text-xs uppercase tracking-wide text-stone-500">Ideas for your {ideas.field}</p>
              <div className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{ideas.text}</div>
              {ideas.field === "outline" && (
                <button className="btn-secondary mt-3 w-full" onClick={useOutlineIdeas}>Copy into my outline</button>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
