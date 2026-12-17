"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

async function myWritingBook(studentId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("books")
    .select("*")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  return data;
}

export async function saveChapter(number: number, content: string): Promise<{ error?: string }> {
  const me = await requireProfile("student");
  const book = await myWritingBook(me.id);
  if (!book || book.status !== "writing") return { error: "Your plan needs teacher approval first." };
  const supabase = await createClient();
  const { data: chapter } = await supabase
    .from("chapters")
    .select("id, status")
    .eq("book_id", book.id)
    .eq("number", number)
    .single();
  if (!chapter) return { error: "Chapter not found." };
  if (chapter.status === "final") return { error: "This chapter is marked final." };
  const { error } = await supabase
    .from("chapters")
    .update({
      content,
      status: chapter.status === "not_started" ? "drafting" : chapter.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", chapter.id);
  return error ? { error: "Could not save. Check your connection." } : {};
}

export async function markFinal(number: number, final: boolean): Promise<void> {
  const me = await requireProfile("student");
  const book = await myWritingBook(me.id);
  if (!book) return;
  const supabase = await createClient();
  await supabase
    .from("chapters")
    .update({ status: final ? "final" : "reviewed" })
    .eq("book_id", book.id)
    .eq("number", number);

  // When every chapter is final, the book moves on to finishing.
  const { data: chapters } = await supabase.from("chapters").select("status").eq("book_id", book.id);
  if (final && chapters?.every((c) => c.status === "final")) {
    await supabase.from("books").update({ status: "finishing" }).eq("id", book.id);
  } else if (!final && book.status === "finishing") {
    await supabase.from("books").update({ status: "writing" }).eq("id", book.id);
  }
  revalidatePath("/student");
  revalidatePath(`/student/chapter/${number}`);
}
