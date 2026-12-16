"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { askCoach } from "@/lib/ai";
import { createClient } from "@/lib/supabase/server";
import { FIELD_HELP, type Plan, type PlanField } from "@/lib/plan";

export async function joinClass(_prev: { error?: string } | undefined, formData: FormData) {
  await requireProfile("student");
  const supabase = await createClient();
  const code = String(formData.get("code") ?? "");
  const { error } = await supabase.rpc("join_group", { code });
  if (error) return { error: "No class found for that code. Check it with your teacher." };
  revalidatePath("/student");
  return {};
}

export async function startBook(formData: FormData) {
  const me = await requireProfile("student");
  const supabase = await createClient();
  const format = formData.get("format") === "comic" ? "comic" : "novel";
  const { data: membership } = await supabase
    .from("group_members")
    .select("group_id")
    .eq("student_id", me.id)
    .limit(1)
    .maybeSingle();
  await supabase.from("books").insert({
    student_id: me.id,
    group_id: membership?.group_id ?? null,
    format,
    target_length: format === "comic" ? 12 : 1500,
  });
  redirect("/student/plan");
}

async function myOpenBook(studentId: string) {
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

export async function savePlan(plan: Plan, submit: boolean): Promise<{ error?: string }> {
  const me = await requireProfile("student");
  const book = await myOpenBook(me.id);
  if (!book) return { error: "Start a book first." };
  if (book.status !== "planning") return { error: "This plan has already been sent to your teacher." };

  const count = Math.min(Math.max(Math.round(plan.chapter_count) || 1, 1), 60);
  if (submit) {
    const missing = [
      !plan.title.trim() && "title",
      !plan.plot.trim() && "plot",
      !plan.characters.trim() && "characters",
      !plan.settings.trim() && "settings",
      !plan.start_date && "start date",
    ].filter(Boolean);
    if (missing.length) return { error: `Please fill in: ${missing.join(", ")}.` };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("books")
    .update({
      format: plan.format,
      title: plan.title.trim(),
      genre: plan.genre.trim(),
      plot: plan.plot,
      characters: plan.characters,
      settings: plan.settings,
      chapter_count: count,
      target_length: Math.max(1, Math.round(plan.target_length) || 1),
      start_date: plan.start_date || null,
      status: submit ? "plan_submitted" : "planning",
      updated_at: new Date().toISOString(),
    })
    .eq("id", book.id);
  if (error) return { error: "Could not save. Please try again." };

  const rows = Array.from({ length: count }, (_, i) => ({
    book_id: book.id,
    number: i + 1,
    summary: (plan.outline[i] ?? "").trim(),
  }));
  await supabase.from("chapters").upsert(rows, { onConflict: "book_id,number" });
  await supabase.from("chapters").delete().eq("book_id", book.id).gt("number", count);

  revalidatePath("/student");
  revalidatePath("/student/plan");
  return {};
}

export async function suggestIdeas(field: PlanField, plan: Plan): Promise<string> {
  const me = await requireProfile("student");
  const lines = [
    `Format: ${plan.format}`,
    `Title: ${plan.title || "(not yet)"}`,
    `Genre: ${plan.genre || "(not yet)"}`,
    `Plot: ${plan.plot || "(not yet)"}`,
    `Characters: ${plan.characters || "(not yet)"}`,
    `Settings: ${plan.settings || "(not yet)"}`,
    `Number of chapters: ${plan.chapter_count}`,
    `Chapter outline so far: ${plan.outline.filter(Boolean).join(" | ") || "(not yet)"}`,
  ];
  return askCoach({
    userId: me.id,
    kind: `plan:${field}`,
    instructions: `The student is planning their book and asked for ideas about the ${field}. ${FIELD_HELP[field]} Keep the answer under 200 words. The student will choose what to use.`,
    input: `Here is my book plan so far:\n${lines.join("\n")}`,
  });
}

export async function addStudentComment(bookId: string, body: string, chapterId?: string) {
  const me = await requireProfile("student");
  if (!body.trim()) return;
  const supabase = await createClient();
  await supabase.from("comments").insert({
    book_id: bookId,
    chapter_id: chapterId ?? null,
    author_id: me.id,
    body: body.trim(),
  });
  revalidatePath("/student");
}
