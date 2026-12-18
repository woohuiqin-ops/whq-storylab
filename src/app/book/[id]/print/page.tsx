import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { loadFullBook, signedImageUrls } from "@/lib/book-data";
import { BookPages } from "./book-pages";
import { PrintButton } from "./print-button";
import "./print.css";

export default function PrintPage({ params }: PageProps<"/book/[id]/print">) {
  return (
    <Suspense fallback={<p className="p-8 text-stone-500">Loading…</p>}>
      <PrintView params={params} />
    </Suspense>
  );
}

async function PrintView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadFullBook(id);
  if (!data) notFound();
  const { book, viewer } = data;
  const complete = book.status === "complete";
  const images = await signedImageUrls([book.cover_image, ...book.chapters.flatMap((c) => c.illustrations)]);

  return (
    <div className="book-print bg-stone-200">
      <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 bg-navy-700 px-4 py-3 text-white">
        <Link href={viewer === "teacher" ? `/teacher/book/${id}` : "/student/finish"} className="text-sm underline">
          ← Back
        </Link>
        <p className="text-sm">
          {complete
            ? "Approved by your teacher. In the print window, choose “Save as PDF”."
            : "Preview only. Your teacher approves the book before it can be downloaded."}
        </p>
        {(complete || viewer === "teacher") && (
          <div className="flex gap-2">
            <PrintButton />
            {complete && (
              <a href={`/api/book/${id}/epub`} className="btn-gold">
                Download EPUB
              </a>
            )}
          </div>
        )}
      </div>

      <BookPages book={book} images={images} />
    </div>
  );
}
