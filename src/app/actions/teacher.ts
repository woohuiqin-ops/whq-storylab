"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

export async function createGroup(formData: FormData) {
  const me = await requireProfile("teacher");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  const supabase = await createClient();
  for (let attempt = 0; attempt < 5; attempt++) {
    const { error } = await supabase.from("groups").insert({ name, teacher_id: me.id, join_code: makeCode() });
    if (!error) break;
  }
  revalidatePath("/teacher");
}

export async function approvePlan(bookId: string) {
  await requireProfile("teacher");
  const supabase = await createClient();
  const { data: book } = await supabase.from("books").select("id, start_date, status").eq("id", bookId).single();
  if (!book || book.status !== "plan_submitted") return;
  const start = book.start_date ?? new Date().toISOString().slice(0, 10);

  await supabase.from("books").update({ status: "writing", start_date: start }).eq("id", bookId);
  // Teachers can't edit chapters directly (they can't change students' writing),
  // so due dates are set by a database function.
  await supabase.rpc("set_due_dates", { b: bookId, start_on: start });
  revalidatePath(`/teacher/book/${bookId}`);
  revalidatePath("/teacher");
}

export async function returnPlan(bookId: string, formData: FormData) {
  const me = await requireProfile("teacher");
  const note = String(formData.get("note") ?? "").trim();
  const supabase = await createClient();
  await supabase.from("books").update({ status: "planning" }).eq("id", bookId).eq("status", "plan_submitted");
  if (note) {
    await supabase.from("comments").insert({ book_id: bookId, author_id: me.id, body: note });
  }
  revalidatePath(`/teacher/book/${bookId}`);
  revalidatePath("/teacher");
}

export async function addTeacherComment(bookId: string, formData: FormData) {
  const me = await requireProfile("teacher");
  const body = String(formData.get("body") ?? "").trim();
  const chapterId = String(formData.get("chapter_id") ?? "") || null;
  if (!body) return;
  const supabase = await createClient();
  await supabase.from("comments").insert({ book_id: bookId, chapter_id: chapterId, author_id: me.id, body });
  revalidatePath(`/teacher/book/${bookId}`, "layout");
}

export async function renameGroup(groupId: string, name: string): Promise<{ error?: string }> {
  const me = await requireProfile("teacher");
  const clean = name.trim();
  if (!clean) return { error: "Please enter a class name." };
  const supabase = await createClient();
  const { error } = await supabase.from("groups").update({ name: clean }).eq("id", groupId).eq("teacher_id", me.id);
  if (error) return { error: "Could not rename the class." };
  revalidatePath("/teacher");
  return {};
}

/** Deletes a class. Students stay, with their books and chapters; they just leave the class. */
export async function deleteGroup(groupId: string): Promise<{ error?: string }> {
  const me = await requireProfile("teacher");
  const supabase = await createClient();
  const { error } = await supabase.from("groups").delete().eq("id", groupId).eq("teacher_id", me.id);
  if (error) return { error: "Could not delete the class." };
  revalidatePath("/teacher");
  return {};
}

export async function approveBook(bookId: string) {
  await requireProfile("teacher");
  const supabase = await createClient();
  await supabase
    .from("books")
    .update({ status: "complete", approved_at: new Date().toISOString() })
    .eq("id", bookId)
    .eq("status", "book_submitted");
  revalidatePath(`/teacher/book/${bookId}`, "layout");
  revalidatePath("/teacher");
}

export async function returnBook(bookId: string, formData: FormData) {
  const me = await requireProfile("teacher");
  const note = String(formData.get("note") ?? "").trim();
  const supabase = await createClient();
  await supabase.from("books").update({ status: "finishing" }).eq("id", bookId).eq("status", "book_submitted");
  if (note) await supabase.from("comments").insert({ book_id: bookId, author_id: me.id, body: note });
  revalidatePath(`/teacher/book/${bookId}`, "layout");
  revalidatePath("/teacher");
}
