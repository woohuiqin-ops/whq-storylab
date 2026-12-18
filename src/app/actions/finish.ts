"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { COVER_STYLES } from "@/lib/cover";

export type FinishDetails = {
  author_name: string;
  dedication: string;
  about_author: string;
  blurb: string;
  cover_style: string;
};

async function myBook(studentId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("books")
    .select("id, status")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  return data;
}

export async function saveFinishing(d: FinishDetails, submit: boolean): Promise<{ error?: string }> {
  const me = await requireProfile("student");
  const book = await myBook(me.id);
  if (!book || book.status !== "finishing") return { error: "Mark every chapter as final first." };
  if (submit && !d.author_name.trim()) return { error: "Please add the author name for the cover." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("books")
    .update({
      author_name: d.author_name.trim(),
      dedication: d.dedication.trim(),
      about_author: d.about_author.trim(),
      blurb: d.blurb.trim(),
      cover_style: d.cover_style in COVER_STYLES ? d.cover_style : "classic",
      status: submit ? "book_submitted" : "finishing",
      updated_at: new Date().toISOString(),
    })
    .eq("id", book.id);
  if (error) return { error: "Could not save. Please try again." };
  revalidatePath("/student");
  revalidatePath("/student/finish");
  return {};
}

const IMAGE_BUCKET = "book-images";
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_PICTURES_PER_CHAPTER = 12;

async function chapterPictures(bookId: string, n: number): Promise<string[] | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("chapters").select("illustrations").eq("book_id", bookId).eq("number", n).maybeSingle();
  return data ? ((data.illustrations as string[]) ?? []) : null;
}

/**
 * target is "cover" (replaces the cover picture) or a chapter number (adds a
 * picture to the end of that chapter's list).
 */
export async function uploadImage(formData: FormData): Promise<{ error?: string }> {
  const me = await requireProfile("student");
  const book = await myBook(me.id);
  if (!book || book.status !== "finishing") return { error: "Pictures can be changed while you are finishing your book." };
  const target = String(formData.get("target") ?? "");
  if (target !== "cover" && !/^\d+$/.test(target)) return { error: "Unknown picture." };
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a picture first." };
  if (!["image/jpeg", "image/png"].includes(file.type)) return { error: "Please use a JPG or PNG picture." };
  if (file.size > MAX_BYTES) return { error: "That picture is too big (3 MB at most)." };

  const supabase = await createClient();
  let existing: string[] = [];
  if (target !== "cover") {
    const list = await chapterPictures(book.id, Number(target));
    if (!list) return { error: "Unknown chapter." };
    if (list.length >= MAX_PICTURES_PER_CHAPTER) return { error: `A chapter can have up to ${MAX_PICTURES_PER_CHAPTER} pictures.` };
    existing = list;
  }

  const ext = file.type === "image/png" ? "png" : "jpg";
  const name = target === "cover" ? "cover" : `chapter-${target}`;
  const path = `${book.id}/${name}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, { contentType: file.type });
  if (error) {
    console.error("uploadImage", error);
    return { error: "Could not upload the picture. Please try again." };
  }

  if (target === "cover") {
    const { data } = await supabase.from("books").select("cover_image").eq("id", book.id).single();
    const { error: dbError } = await supabase.from("books").update({ cover_image: path }).eq("id", book.id);
    if (dbError) return { error: "Could not save the picture. Please try again." };
    if (data?.cover_image) await supabase.storage.from(IMAGE_BUCKET).remove([data.cover_image]);
  } else {
    const { error: dbError } = await supabase
      .from("chapters")
      .update({ illustrations: [...existing, path] })
      .eq("book_id", book.id)
      .eq("number", Number(target));
    if (dbError) return { error: "Could not save the picture. Please try again." };
  }
  revalidatePath("/student/finish");
  return {};
}

/** Removes the cover picture (target "cover") or one picture from a chapter. */
export async function removeImage(target: string, path?: string): Promise<{ error?: string }> {
  const me = await requireProfile("student");
  const book = await myBook(me.id);
  if (!book || book.status !== "finishing") return { error: "Pictures can be changed while you are finishing your book." };
  const supabase = await createClient();
  let old: string | null = null;
  if (target === "cover") {
    const { data } = await supabase.from("books").select("cover_image").eq("id", book.id).single();
    old = data?.cover_image ?? null;
    await supabase.from("books").update({ cover_image: null }).eq("id", book.id);
  } else {
    const list = await chapterPictures(book.id, Number(target));
    if (!list || !path || !list.includes(path)) return { error: "Picture not found." };
    old = path;
    await supabase
      .from("chapters")
      .update({ illustrations: list.filter((p) => p !== path) })
      .eq("book_id", book.id)
      .eq("number", Number(target));
  }
  if (old) await supabase.storage.from(IMAGE_BUCKET).remove([old]);
  revalidatePath("/student/finish");
  return {};
}

/** Moves a chapter picture one place earlier or later. */
export async function moveImage(n: number, path: string, dir: -1 | 1): Promise<{ error?: string }> {
  const me = await requireProfile("student");
  const book = await myBook(me.id);
  if (!book || book.status !== "finishing") return { error: "Pictures can be changed while you are finishing your book." };
  const list = await chapterPictures(book.id, n);
  const i = list?.indexOf(path) ?? -1;
  if (!list || i < 0 || i + dir < 0 || i + dir >= list.length) return {};
  [list[i], list[i + dir]] = [list[i + dir], list[i]];
  const supabase = await createClient();
  await supabase.from("chapters").update({ illustrations: list }).eq("book_id", book.id).eq("number", n);
  revalidatePath("/student/finish");
  return {};
}
