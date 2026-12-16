"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { askCoach } from "@/lib/ai";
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

export async function submitChapter(number: number, content: string): Promise<{ error?: string }> {
  const me = await requireProfile("student");
  const saved = await saveChapter(number, content);
  if (saved.error) return saved;
  if (content.trim().length < 50) return { error: "Write a bit more before asking for a review." };

  const book = (await myWritingBook(me.id))!;
  const supabase = await createClient();
  const { data: chapters } = await supabase
    .from("chapters")
    .select("id, number, summary, status")
    .eq("book_id", book.id)
    .order("number");
  const chapter = chapters!.find((c) => c.number === number)!;
  await supabase
    .from("chapters")
    .update({ status: "submitted", submitted_at: new Date().toISOString() })
    .eq("id", chapter.id);

  const isComic = book.format === "comic";
  const outline = chapters!.map((c) => `Chapter ${c.number}: ${c.summary || "(no summary)"}`).join("\n");
  let review: string;
  try {
    review = await askCoach({
      userId: me.id,
      kind: "chapter_review",
      effort: "medium",
      maxTokens: 8000,
      instructions: `Review one chapter of the student's ${isComic ? "comic script" : "novel"}. Structure your feedback exactly like this:
**What works well** – 2 or 3 specific strengths, quoting short phrases from the chapter.
**Ideas to make it stronger** – 3 to 5 concrete suggestions about ${isComic ? "panel flow, visual description, dialogue and pacing" : "pacing, dialogue, description and showing rather than telling"}. Give a short example of the technique, not a rewrite of their text.
**Spelling and grammar** – up to 5 corrections in the form "original → corrected". Skip this section if there are none.
**Does it follow your plan?** – compare with the chapter's outline line and the characters; note anything that drifted or is inconsistent.
End with one encouraging sentence. Keep the whole review under 400 words.`,
      input: `Book: ${book.title} (${book.genre || "genre not set"})
Plot: ${book.plot}
Characters: ${book.characters}
Settings: ${book.settings}
Outline:
${outline}

Target length: ${book.target_length} ${isComic ? "panels" : "words"}.

Here is Chapter ${number} (outline: ${chapter.summary || "none"}):
"""
${content}
"""`,
    });
  } catch {
    revalidatePath("/student");
    return { error: "Saved and submitted, but the AI coach is busy. Your teacher can still see it. Try 'Ask for review' again later." };
  }

  await supabase
    .from("chapters")
    .update({ status: "reviewed", ai_review: review, ai_reviewed_at: new Date().toISOString() })
    .eq("id", chapter.id);
  revalidatePath("/student");
  revalidatePath(`/student/chapter/${number}`);
  return {};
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
