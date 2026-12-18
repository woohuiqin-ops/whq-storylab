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

/** target is "cover" or a chapter number. */
async function currentPath(bookId: string, target: string) {
  const supabase = await createClient();
  if (target === "cover") {
    const { data } = await supabase.from("books").select("cover_image").eq("id", bookId).single();
    return data?.cover_image as string | null;
  }
  const { data } = await supabase.from("chapters").select("illustration").eq("book_id", bookId).eq("number", Number(target)).single();
  return data?.illustration as string | null;
}

async function setPath(bookId: string, target: string, path: string | null) {
  const supabase = await createClient();
  if (target === "cover") return supabase.from("books").update({ cover_image: path }).eq("id", bookId);
  return supabase.from("chapters").update({ illustration: path }).eq("book_id", bookId).eq("number", Number(target));
}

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

  const ext = file.type === "image/png" ? "png" : "jpg";
  const name = target === "cover" ? "cover" : `chapter-${target}`;
  const path = `${book.id}/${name}-${Date.now()}.${ext}`;
  const supabase = await createClient();
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, { contentType: file.type });
  if (error) {
    console.error("uploadImage", error);
    return { error: "Could not upload the picture. Please try again." };
  }
  const old = await currentPath(book.id, target);
  const { error: dbError } = await setPath(book.id, target, path);
  if (dbError) return { error: "Could not save the picture. Please try again." };
  if (old) await supabase.storage.from(IMAGE_BUCKET).remove([old]);
  revalidatePath("/student/finish");
  return {};
}

export async function removeImage(target: string): Promise<{ error?: string }> {
  const me = await requireProfile("student");
  const book = await myBook(me.id);
  if (!book || book.status !== "finishing") return { error: "Pictures can be changed while you are finishing your book." };
  const old = await currentPath(book.id, target);
  await setPath(book.id, target, null);
  if (old) {
    const supabase = await createClient();
    await supabase.storage.from(IMAGE_BUCKET).remove([old]);
  }
  revalidatePath("/student/finish");
  return {};
}
