import "server-only";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { CoachRequest } from "@/lib/ai";

/** Saves the chapter, marks it submitted and builds the review request. */
export async function prepareReview(
  userId: string,
  number: number,
  content: string,
): Promise<{ error: string } | { chapterId: string; request: CoachRequest }> {
  if (content.trim().length < 50) return { error: "Write a bit more before asking for a review." };
  const supabase = await createClient();
  const { data: book } = await supabase
    .from("books")
    .select("*")
    .eq("student_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  if (!book || book.status !== "writing") return { error: "Your plan needs teacher approval first." };

  const { data: chapters } = await supabase
    .from("chapters")
    .select("id, number, summary, status")
    .eq("book_id", book.id)
    .order("number");
  const chapter = chapters?.find((c) => c.number === number);
  if (!chapter) return { error: "Chapter not found." };
  if (chapter.status === "final") return { error: "This chapter is marked final." };

  const { error } = await supabase
    .from("chapters")
    .update({ content, status: "submitted", submitted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", chapter.id);
  if (error) return { error: "Could not save your chapter. Please try again." };

  const isComic = book.format === "comic";
  const outline = chapters!.map((c) => `Chapter ${c.number}: ${c.summary || "(no summary)"}`).join("\n");
  return {
    chapterId: chapter.id,
    request: {
      userId,
      kind: "chapter_review",
      effort: "high",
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
    },
  };
}

/** Stores the finished review. Runs after the stream ends, so it uses the service key. */
export async function finishReview(chapterId: string, text: string) {
  if (!text) return;
  await createAdminClient()
    .from("chapters")
    .update({ status: "reviewed", ai_review: text, ai_reviewed_at: new Date().toISOString() })
    .eq("id", chapterId);
}
