import Link from "next/link";
import { Suspense } from "react";
import { Header } from "@/components/header";
import { BookStatus, ChapterStatus, pace } from "@/components/status";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { startBook } from "@/app/actions/student";
import { JoinClass } from "./join-class";

export default function StudentPage() {
  return (
    <Suspense fallback={<p className="p-8 text-stone-500">Loading…</p>}>
      <StudentHome />
    </Suspense>
  );
}

async function StudentHome() {
  const me = await requireProfile("student");
  const supabase = await createClient();
  const [{ data: groups }, { data: book }] = await Promise.all([
    supabase.from("group_members").select("groups(name)").eq("student_id", me.id),
    supabase
      .from("books")
      .select("id, title, format, status, chapter_count, start_date")
      .eq("student_id", me.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const className = (groups?.[0]?.groups as unknown as { name: string } | null)?.name;

  const [{ data: chapters }, { data: comments }] = book
    ? await Promise.all([
        supabase.from("chapters").select("id, number, summary, status, due_date").eq("book_id", book.id).order("number"),
        supabase
          .from("comments")
          .select("id, body, created_at, chapter_id, profiles(full_name)")
          .eq("book_id", book.id)
          .is("chapter_id", null)
          .order("created_at", { ascending: false }),
      ])
    : [{ data: null }, { data: null }];

  const today = new Date().toISOString().slice(0, 10);
  const status = chapters && book?.status === "writing" ? pace(chapters, today) : null;
  const doneCount = chapters?.filter((c) => ["submitted", "reviewed", "final"].includes(c.status)).length ?? 0;

  return (
    <>
      <Header name={me.full_name} role="student" />
      <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8">
        <h1 className="text-2xl font-bold">Hi {me.full_name.split(" ")[0]}!</h1>
        {className ? (
          <p className="text-sm text-stone-600">Class: <strong>{className}</strong></p>
        ) : (
          <JoinClass />
        )}

        {!book && (
          <form action={startBook} className="card space-y-4">
            <h2 className="text-lg font-semibold">Start your book</h2>
            <p className="text-sm text-stone-600">What would you like to create?</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="cursor-pointer rounded-xl border border-stone-300 p-4 has-[:checked]:border-navy-500 has-[:checked]:bg-navy-50">
                <input type="radio" name="format" value="novel" defaultChecked className="sr-only" />
                <span className="font-semibold">A book or novel</span>
                <span className="mt-1 block text-sm text-stone-600">Chapters of prose, with optional illustrations.</span>
              </label>
              <label className="cursor-pointer rounded-xl border border-stone-300 p-4 has-[:checked]:border-navy-500 has-[:checked]:bg-navy-50">
                <input type="radio" name="format" value="comic" className="sr-only" />
                <span className="font-semibold">A comic</span>
                <span className="mt-1 block text-sm text-stone-600">Write panel scripts; AI can draw the artwork at the end.</span>
              </label>
            </div>
            <button className="btn">Start planning</button>
          </form>
        )}

        {book && (
          <section className="card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{book.title || "Untitled book"}</h2>
              <div className="flex gap-2">
                <span className="badge bg-stone-100 text-stone-700">{book.format === "comic" ? "Comic" : "Novel"}</span>
                <BookStatus status={book.status} />
                {status && <span className={`badge ${status.cls}`}>{status.label}</span>}
              </div>
            </div>
            {book.status === "planning" && (
              <p className="text-sm text-stone-600">
                Fill in your plan, ask the AI coach for ideas, then send it to your teacher.
              </p>
            )}
            {book.status === "plan_submitted" && (
              <p className="text-sm text-stone-600">Your plan is with your teacher. You&apos;ll start writing once it&apos;s approved.</p>
            )}
            {book.status === "writing" && (
              <p className="text-sm text-stone-600">
                {doneCount} of {book.chapter_count} chapters submitted. One chapter is due each week from {book.start_date}.
              </p>
            )}
            {book.status === "finishing" && (
              <p className="text-sm text-stone-600">All chapters are final. Choose a cover and add the finishing touches.</p>
            )}
            {book.status === "book_submitted" && (
              <p className="text-sm text-stone-600">Your finished book is with your teacher for final approval.</p>
            )}
            {book.status === "complete" && (
              <p className="text-sm text-stone-600">Your teacher approved your book. You can download it now.</p>
            )}
            <div className="flex flex-wrap gap-3">
              {["finishing", "book_submitted", "complete"].includes(book.status) && (
                <Link href="/student/finish" className="btn-gold">
                  {book.status === "complete" ? "Download my book" : "Finish my book"}
                </Link>
              )}
              <Link href="/student/plan" className="btn-secondary">
                {book.status === "planning" ? "Work on my plan" : "View my plan"}
              </Link>
            </div>
          </section>
        )}

        {comments && comments.length > 0 && (
          <section className="card space-y-3">
            <h2 className="font-semibold">Comments from your teacher</h2>
            {comments.map((c) => (
              <div key={c.id} className="rounded-lg bg-stone-50 p-3 text-sm">
                <p className="whitespace-pre-wrap">{c.body}</p>
                <p className="mt-1 text-xs text-stone-500">
                  {(c.profiles as unknown as { full_name: string } | null)?.full_name} · {new Date(c.created_at).toLocaleDateString()}
                </p>
              </div>
            ))}
          </section>
        )}

        {book && ["writing", "finishing", "book_submitted", "complete"].includes(book.status) && chapters && (
          <section className="card">
            <h2 className="mb-3 font-semibold">Chapters</h2>
            <ul className="divide-y divide-stone-100">
              {chapters.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <Link href={`/student/chapter/${c.number}`} className="hover:underline">
                    <strong className="text-navy-700">Chapter {c.number}</strong>
                    {c.summary && <span className="text-stone-600"> · {c.summary}</span>}
                  </Link>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-xs text-stone-500">Due {c.due_date}</span>
                    <ChapterStatus status={c.status} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
