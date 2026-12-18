import type { FullBook } from "@/lib/book-data";
import { paragraphs } from "@/lib/book-text";
import { coverSvg } from "@/lib/cover";

/** The pages of a finished book, laid out for screen preview and printing. */
/* eslint-disable @next/next/no-img-element -- signed Storage links, printed as-is */
export function BookPages({ book, images = {} }: { book: FullBook; images?: Record<string, string> }) {
  const year = (book.approved_at ? new Date(book.approved_at) : new Date()).getFullYear();
  const cover = coverSvg({ title: book.title, author: book.author_name, genre: book.genre, style: book.cover_style });
  return (
    <article className={`mx-auto max-w-[8.5in] py-8 print:py-0 ${book.format === "comic" ? "comic" : ""}`}>
      {book.cover_image && images[book.cover_image] ? (
        <section className="page cover-page">
          <img src={images[book.cover_image]} alt={`Cover of ${book.title}`} />
        </section>
      ) : (
        <section className="page cover-page" dangerouslySetInnerHTML={{ __html: cover }} />
      )}

      <section className="page title-page">
        <h1>{book.title || "Untitled"}</h1>
        <p className="by">by {book.author_name}</p>
        <p className="imprint">WHQ Learning Hub · StoryLab</p>
      </section>

      <section className="page copyright-page">
        <p>
          {book.title || "Untitled"}
          <br />© {year} {book.author_name} and WHQ Learning Hub. All rights reserved.
        </p>
        <p>Written during a WHQ Learning Hub creative writing workshop.</p>
      </section>

      {book.dedication && (
        <section className="page dedication-page">
          <p>{book.dedication}</p>
        </section>
      )}

      {book.chapters.map((c) => (
        <section key={c.number} className="page chapter">
          <p className="chapter-label">Chapter {c.number}</p>
          {c.illustrations
            .filter((p) => images[p])
            .map((p, i) => (
              <img key={p} className="illustration" src={images[p]} alt={`Chapter ${c.number}, picture ${i + 1}`} />
            ))}
          {paragraphs(c.content).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {!c.content.trim() && <p className="empty">This chapter is empty.</p>}
        </section>
      ))}

      {book.about_author && (
        <section className="page about">
          <h2>About the author</h2>
          {paragraphs(book.about_author).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </section>
      )}

      {book.blurb && (
        <section className="page back-cover">
          <h2>{book.title}</h2>
          {paragraphs(book.blurb).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          <p className="imprint">WHQ Learning Hub · StoryLab</p>
        </section>
      )}
    </article>
  );
}
