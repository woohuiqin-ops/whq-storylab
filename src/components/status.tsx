const BOOK: Record<string, [string, string]> = {
  planning: ["Planning", "bg-amber-100 text-amber-800"],
  plan_submitted: ["Plan waiting for teacher", "bg-sky-100 text-sky-800"],
  writing: ["Writing", "bg-navy-100 text-navy-800"],
  finishing: ["Finishing", "bg-violet-100 text-violet-800"],
  book_submitted: ["Book waiting for teacher", "bg-sky-100 text-sky-800"],
  complete: ["Complete", "bg-emerald-100 text-emerald-800"],
};

const CHAPTER: Record<string, [string, string]> = {
  not_started: ["Not started", "bg-stone-100 text-stone-700"],
  drafting: ["Drafting", "bg-amber-100 text-amber-800"],
  submitted: ["Submitted", "bg-sky-100 text-sky-800"],
  reviewed: ["Reviewed", "bg-navy-100 text-navy-800"],
  final: ["Final", "bg-emerald-100 text-emerald-800"],
};

export function BookStatus({ status }: { status: string }) {
  const [label, cls] = BOOK[status] ?? [status, "bg-stone-100"];
  return <span className={`badge ${cls}`}>{label}</span>;
}

export function ChapterStatus({ status }: { status: string }) {
  const [label, cls] = CHAPTER[status] ?? [status, "bg-stone-100"];
  return <span className={`badge ${cls}`}>{label}</span>;
}

/** On track / due soon / behind, from the chapters' due dates. */
export function pace(chapters: { status: string; due_date: string | null }[], today: string) {
  const done = (s: string) => s === "submitted" || s === "reviewed" || s === "final";
  const overdue = chapters.filter((c) => c.due_date && c.due_date < today && !done(c.status)).length;
  if (overdue > 0) return { key: "behind", label: `Behind (${overdue} late)`, cls: "bg-red-100 text-red-800" };
  const soon = chapters.find((c) => {
    if (!c.due_date || done(c.status)) return false;
    const days = (Date.parse(c.due_date) - Date.parse(today)) / 864e5;
    return days >= 0 && days <= 2;
  });
  if (soon) return { key: "soon", label: "Due soon", cls: "bg-amber-100 text-amber-800" };
  return { key: "ok", label: "On track", cls: "bg-emerald-100 text-emerald-800" };
}
