import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Header } from "@/components/header";
import { requireProfile } from "@/lib/auth";
import { signedImageUrls } from "@/lib/book-data";
import { createClient } from "@/lib/supabase/server";
import { FinishForm } from "./finish-form";

export default function FinishPage() {
  return (
    <Suspense fallback={<p className="p-8 text-stone-500">Loading…</p>}>
      <FinishLoader />
    </Suspense>
  );
}

async function FinishLoader() {
  const me = await requireProfile("student");
  const supabase = await createClient();
  const { data: book } = await supabase
    .from("books")
    .select("id, title, genre, format, status, author_name, dedication, about_author, blurb, cover_style, cover_image")
    .eq("student_id", me.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!book || !["finishing", "book_submitted", "complete"].includes(book.status)) redirect("/student");
  const { data: chapters } = await supabase
    .from("chapters")
    .select("number, summary, illustrations")
    .eq("book_id", book.id)
    .order("number");
  const images = await signedImageUrls([book.cover_image, ...(chapters ?? []).flatMap((c) => c.illustrations as string[])]);

  return (
    <>
      <Header name={me.full_name} role="student" />
      <main className="mx-auto w-full max-w-5xl px-4 py-8">
        <Link href="/student" className="text-sm text-navy-700 underline">← My book</Link>
        <p className="eyebrow mt-4">Final stage</p>
        <h1 className="mt-1 text-3xl font-semibold">Finish your book</h1>
        <FinishForm
          bookId={book.id}
          title={book.title}
          genre={book.genre}
          status={book.status}
          coverUrl={book.cover_image ? images[book.cover_image] : undefined}
          isComic={book.format === "comic"}
          chapters={(chapters ?? []).map((c) => ({
            number: c.number,
            summary: c.summary,
            pictures: (c.illustrations as string[]).map((path) => ({ path, url: images[path] })),
          }))}
          initial={{
            author_name: book.author_name || me.full_name,
            dedication: book.dedication,
            about_author: book.about_author,
            blurb: book.blurb,
            cover_style: book.cover_style,
          }}
        />
      </main>
    </>
  );
}
