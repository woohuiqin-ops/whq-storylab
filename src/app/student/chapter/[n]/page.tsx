import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Header } from "@/components/header";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ChapterEditor } from "./chapter-editor";

export default function ChapterPage({ params }: PageProps<"/student/chapter/[n]">) {
  return (
    <Suspense fallback={<p className="p-8 text-stone-500">Loading…</p>}>
      <ChapterLoader params={params} />
    </Suspense>
  );
}

async function ChapterLoader({ params }: { params: Promise<{ n: string }> }) {
  const number = Number((await params).n);
  const me = await requireProfile("student");
  const supabase = await createClient();
  const { data: book } = await supabase
    .from("books")
    .select("id, title, format, status, characters, target_length, chapter_count")
    .eq("student_id", me.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!book || !["writing", "finishing", "complete"].includes(book.status)) redirect("/student");

  const { data: chapter } = await supabase
    .from("chapters")
    .select("id, number, summary, content, status, due_date, ai_review")
    .eq("book_id", book.id)
    .eq("number", number)
    .maybeSingle();
  if (!chapter) notFound();

  const { data: comments } = await supabase
    .from("comments")
    .select("id, body, created_at, profiles(full_name)")
    .eq("chapter_id", chapter.id)
    .order("created_at", { ascending: false });

  return (
    <>
      <Header name={me.full_name} role="student" />
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <div className="flex items-center justify-between text-sm">
          <Link href="/student" className="text-indigo-700 underline">← My book</Link>
          <span className="flex gap-3">
            {number > 1 && <Link className="text-indigo-700 underline" href={`/student/chapter/${number - 1}`}>Previous chapter</Link>}
            {number < book.chapter_count && <Link className="text-indigo-700 underline" href={`/student/chapter/${number + 1}`}>Next chapter</Link>}
          </span>
        </div>
        <h1 className="mt-2 text-2xl font-bold">Chapter {number}</h1>
        <p className="text-sm text-stone-600">{book.title} · Due {chapter.due_date ?? "–"}</p>
        <ChapterEditor
          number={number}
          initialContent={chapter.content}
          status={chapter.status}
          summary={chapter.summary}
          characters={book.characters}
          target={book.target_length}
          isComic={book.format === "comic"}
          review={chapter.ai_review}
          comments={(comments ?? []).map((c) => ({
            id: c.id,
            body: c.body,
            date: new Date(c.created_at).toLocaleDateString(),
            author: (c.profiles as unknown as { full_name: string } | null)?.full_name ?? "",
          }))}
        />
      </main>
    </>
  );
}
