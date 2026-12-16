import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Header } from "@/components/header";
import { ChapterStatus } from "@/components/status";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addTeacherComment } from "@/app/actions/teacher";

export default function TeacherChapterPage({ params }: PageProps<"/teacher/book/[id]/chapter/[n]">) {
  return (
    <Suspense fallback={<p className="p-8 text-stone-500">Loading…</p>}>
      <ChapterView params={params} />
    </Suspense>
  );
}

async function ChapterView({ params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  const me = await requireProfile("teacher");
  const supabase = await createClient();
  const [{ data: book }, { data: chapter }] = await Promise.all([
    supabase.from("books").select("id, title, format, target_length, chapter_count, profiles(full_name)").eq("id", id).maybeSingle(),
    supabase.from("chapters").select("*").eq("book_id", id).eq("number", Number(n)).maybeSingle(),
  ]);
  if (!book || !chapter) notFound();
  const { data: comments } = await supabase
    .from("comments")
    .select("id, body, created_at, profiles(full_name)")
    .eq("chapter_id", chapter.id)
    .order("created_at", { ascending: false });

  const student = (book.profiles as unknown as { full_name: string } | null)?.full_name ?? "Student";
  const isComic = book.format === "comic";
  const count = isComic
    ? (chapter.content.match(/^\s*panel\s+\d+/gim) ?? []).length
    : (chapter.content.trim().match(/\S+/g) ?? []).length;

  return (
    <>
      <Header name={me.full_name} role="teacher" />
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <Link href={`/teacher/book/${id}`} className="text-sm text-indigo-700 underline">← {book.title || "Book"} by {student}</Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold">Chapter {chapter.number}</h1>
          <span className="flex items-center gap-2 text-sm">
            <span className="text-stone-500">Due {chapter.due_date ?? "–"} · {count} / {book.target_length} {isComic ? "panels" : "words"}</span>
            <ChapterStatus status={chapter.status} />
          </span>
        </div>
        {chapter.summary && <p className="text-sm text-stone-600">Plan: {chapter.summary}</p>}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <article className="card whitespace-pre-wrap font-serif leading-relaxed">
            {chapter.content || <span className="font-sans text-stone-400">Nothing written yet.</span>}
          </article>
          <aside className="space-y-4">
            <form action={addTeacherComment.bind(null, id)} className="card space-y-2">
              <h2 className="font-semibold">Comment on this chapter</h2>
              <input type="hidden" name="chapter_id" value={chapter.id} />
              <textarea name="body" className="input" rows={4} required placeholder={`Feedback for ${student}…`} />
              <button className="btn">Post comment</button>
              {(comments ?? []).map((c) => (
                <div key={c.id} className="rounded-lg bg-stone-50 p-3 text-sm">
                  <p className="whitespace-pre-wrap">{c.body}</p>
                  <p className="mt-1 text-xs text-stone-500">
                    {(c.profiles as unknown as { full_name: string } | null)?.full_name} · {new Date(c.created_at).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </form>
            <div className="card text-sm">
              <h2 className="font-semibold">AI coach review</h2>
              <div className="mt-2 whitespace-pre-wrap leading-relaxed">{chapter.ai_review ?? "Not reviewed yet."}</div>
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}
