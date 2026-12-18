import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Header } from "@/components/header";
import { BookStatus, ChapterStatus, pace } from "@/components/status";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addTeacherComment, approveBook, approvePlan, returnBook, returnPlan } from "@/app/actions/teacher";

export default function TeacherBookPage({ params }: PageProps<"/teacher/book/[id]">) {
  return (
    <Suspense fallback={<p className="p-8 text-stone-500">Loading…</p>}>
      <BookView params={params} />
    </Suspense>
  );
}

async function BookView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireProfile("teacher");
  const supabase = await createClient();
  const { data: book } = await supabase
    .from("books")
    .select("*, profiles(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (!book) notFound();

  const [{ data: chapters }, { data: comments }, { data: latest }] = await Promise.all([
    supabase.from("chapters").select("id, number, summary, status, due_date").eq("book_id", id).order("number"),
    supabase
      .from("comments")
      .select("id, body, created_at, chapter_id, profiles(full_name)")
      .eq("book_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("books")
      .select("id")
      .eq("student_id", book.student_id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const student = (book.profiles as { full_name: string } | null)?.full_name ?? "Student";
  const today = new Date().toISOString().slice(0, 10);
  const p = book.status === "writing" && chapters ? pace(chapters, today) : null;
  const isComic = book.format === "comic";

  const section = (label: string, text: string) => (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</h3>
      <p className="mt-1 whitespace-pre-wrap text-sm">{text || <span className="text-stone-400">Not filled in yet</span>}</p>
    </div>
  );

  return (
    <>
      <Header name={me.full_name} role="teacher" />
      <main className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8">
        <Link href="/teacher" className="text-sm text-navy-700 underline">← All students</Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{book.title || "Untitled book"}</h1>
            <p className="text-sm text-stone-600">by {student} · {isComic ? "Comic" : "Novel"}{book.genre && ` · ${book.genre}`}</p>
          </div>
          <div className="flex gap-2">
            <BookStatus status={book.status} />
            {p && <span className={`badge ${p.cls}`}>{p.label}</span>}
          </div>
        </div>

        {latest && latest.id !== id && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            This is an older book. {student} is working on a newer one.{" "}
            <Link href={`/teacher/book/${latest.id}`} className="font-semibold underline">Open the current book</Link>
          </p>
        )}

        {book.status === "plan_submitted" && (
          <section className="card space-y-3 border-sky-300 bg-sky-50">
            <h2 className="font-semibold">This plan is waiting for your approval</h2>
            <p className="text-sm text-stone-700">
              Approving starts the weekly schedule from {book.start_date ?? "today"}: chapter 1 is due one week later.
            </p>
            <div className="flex flex-wrap gap-3">
              <form action={approvePlan.bind(null, id)}>
                <button className="btn">Approve plan</button>
              </form>
            </div>
            <form action={returnPlan.bind(null, id)} className="space-y-2">
              <textarea name="note" className="input" rows={3} placeholder="Or send it back with a note on what to improve…" />
              <button className="btn-secondary">Send back with note</button>
            </form>
          </section>
        )}

        {book.status === "book_submitted" && (
          <section className="card space-y-3 border-sky-300 bg-sky-50">
            <h2 className="font-semibold">This book is waiting for your final approval</h2>
            <p className="text-sm text-stone-700">
              Read the preview first. Approving lets {student} download the e-book. It does not publish it anywhere.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href={`/book/${id}/print`} target="_blank" className="btn-secondary">Preview the book</Link>
              <form action={approveBook.bind(null, id)}>
                <button className="btn">Approve book</button>
              </form>
            </div>
            <form action={returnBook.bind(null, id)} className="space-y-2">
              <textarea name="note" className="input" rows={3} placeholder="Or send it back with a note on what to fix…" />
              <button className="btn-secondary">Send back with note</button>
            </form>
          </section>
        )}

        {["finishing", "complete"].includes(book.status) && (
          <section className="card flex flex-wrap items-center gap-3">
            <p className="text-sm text-stone-700">
              {book.status === "complete" ? "Book approved." : `${student} is adding the cover and finishing touches.`}
            </p>
            <Link href={`/book/${id}/print`} target="_blank" className="btn-secondary">Preview the book</Link>
            {book.status === "complete" && <a href={`/api/book/${id}/epub`} className="btn-secondary">Download EPUB</a>}
          </section>
        )}

        <section className="card space-y-4">
          <h2 className="text-lg font-semibold">Plan</h2>
          {section("Plot", book.plot)}
          {section("Characters", book.characters)}
          {section("Settings", book.settings)}
          <p className="text-sm text-stone-600">
            {book.chapter_count} chapters · {book.target_length} {isComic ? "panels" : "words"} per chapter · starts {book.start_date ?? "not set"}
          </p>
        </section>

        <section className="card">
          <h2 className="mb-3 text-lg font-semibold">Chapters</h2>
          <ul className="divide-y divide-stone-100">
            {(chapters ?? []).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <Link href={`/teacher/book/${id}/chapter/${c.number}`} className="hover:underline"><strong className="text-navy-700">Chapter {c.number}</strong>{c.summary && <span className="text-stone-600"> · {c.summary}</span>}</Link>
                <span className="flex shrink-0 items-center gap-2">
                  {c.due_date && <span className="text-xs text-stone-500">Due {c.due_date}</span>}
                  <ChapterStatus status={c.status} />
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card space-y-3">
          <h2 className="text-lg font-semibold">Comments</h2>
          <form action={addTeacherComment.bind(null, id)} className="space-y-2">
            <textarea name="body" className="input" rows={3} placeholder={`Write a comment for ${student}…`} required />
            <button className="btn">Post comment</button>
          </form>
          {(comments ?? []).filter((c) => !c.chapter_id).map((c) => (
            <div key={c.id} className="rounded-lg bg-stone-50 p-3 text-sm">
              <p className="whitespace-pre-wrap">{c.body}</p>
              <p className="mt-1 text-xs text-stone-500">
                {(c.profiles as unknown as { full_name: string } | null)?.full_name} · {new Date(c.created_at).toLocaleDateString()}
              </p>
            </div>
          ))}
        </section>
      </main>
    </>
  );
}
