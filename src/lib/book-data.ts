import "server-only";
import { createClient } from "@/lib/supabase/server";

export type FullBook = {
  id: string;
  title: string;
  genre: string;
  format: string;
  status: string;
  author_name: string;
  dedication: string;
  about_author: string;
  blurb: string;
  cover_style: string;
  approved_at: string | null;
  cover_image: string | null;
  chapters: { number: number; summary: string; content: string; illustration: string | null }[];
};

/**
 * Loads a book and its chapters for the print page and EPUB export.
 * Row-level security decides who can read it: the student who wrote it or a
 * teacher of their class. Anyone else gets null.
 */
export async function loadFullBook(id: string): Promise<{ book: FullBook; viewer: "student" | "teacher" } | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: book } = await supabase
    .from("books")
    .select("id, student_id, title, genre, format, status, author_name, dedication, about_author, blurb, cover_style, approved_at, cover_image, profiles(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (!book) return null;

  const { data: chapters } = await supabase
    .from("chapters")
    .select("number, summary, content, illustration")
    .eq("book_id", id)
    .order("number");

  const studentName = (book.profiles as unknown as { full_name: string } | null)?.full_name ?? "";
  return {
    viewer: book.student_id === user.id ? "student" : "teacher",
    book: {
      ...book,
      author_name: book.author_name || studentName,
      dedication: book.dedication ?? "",
      about_author: book.about_author ?? "",
      blurb: book.blurb ?? "",
      cover_style: book.cover_style ?? "classic",
      chapters: chapters ?? [],
    } as FullBook,
  };
}

export const IMAGE_BUCKET = "book-images";

/** Short-lived links to a book's uploaded pictures, keyed by storage path. */
export async function signedImageUrls(paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const list = paths.filter((p): p is string => !!p);
  if (!list.length) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from(IMAGE_BUCKET).createSignedUrls(list, 60 * 60);
  const out: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  return out;
}

/** Downloads a book's uploaded pictures, for building the EPUB. */
export async function downloadImages(paths: (string | null | undefined)[]): Promise<Record<string, Uint8Array>> {
  const supabase = await createClient();
  const out: Record<string, Uint8Array> = {};
  await Promise.all(
    paths.filter((p): p is string => !!p).map(async (p) => {
      const { data } = await supabase.storage.from(IMAGE_BUCKET).download(p);
      if (data) out[p] = new Uint8Array(await data.arrayBuffer());
    }),
  );
  return out;
}
