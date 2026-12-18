import { createClient } from "@/lib/supabase/server";
import { streamCoach } from "@/lib/ai";
import { FIELD_HELP, type Plan, type PlanField } from "@/lib/plan";
import { finishReview, prepareReview } from "@/lib/review";

// Allow the AI answer time to stream on platforms that support longer requests.
export const maxDuration = 60;

type Body =
  | { kind: "idea"; field: PlanField; plan: Plan }
  | { kind: "review"; number: number; content: string }
  | { kind: "blurb" }
  | { kind: "image_prompts"; target: string };

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Please sign in again.", { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "student") return new Response("Only students can ask the coach.", { status: 403 });

  const body = (await request.json()) as Body;
  const headers = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" };

  if (body.kind === "idea") {
    if (!(body.field in FIELD_HELP)) return new Response("Unknown field.", { status: 400 });
    const plan = body.plan;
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
    const stream = streamCoach({
      userId: user.id,
      kind: `plan:${body.field}`,
      maxTokens: 3000,
      instructions: `The student is planning their book and asked for ideas about the ${body.field}. ${FIELD_HELP[body.field]} Keep the answer under 200 words. The student will choose what to use.`,
      input: `Here is my book plan so far:\n${lines.join("\n")}`,
    });
    return new Response(stream, { headers });
  }

  if (body.kind === "review") {
    const prepared = await prepareReview(user.id, Number(body.number), String(body.content ?? ""));
    if ("error" in prepared) return new Response(prepared.error, { status: 400 });
    const stream = streamCoach(prepared.request, (text) => finishReview(prepared.chapterId, text));
    return new Response(stream, { headers });
  }

  if (body.kind === "blurb") {
    const { data: book } = await supabase
      .from("books")
      .select("id, title, genre, plot, characters, format")
      .eq("student_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();
    if (!book) return new Response("No book found.", { status: 400 });
    const { data: chapters } = await supabase.from("chapters").select("number, summary").eq("book_id", book.id).order("number");
    const stream = streamCoach({
      userId: user.id,
      kind: "blurb",
      maxTokens: 2000,
      instructions:
        "Help the student write the back-cover blurb for their finished book. Give 2 short options (60 to 90 words each), labelled Option 1 and Option 2. Hook the reader with the main character and the central problem, and don't reveal the ending. The student will choose one and edit it.",
      input: `Title: ${book.title}\nGenre: ${book.genre}\nFormat: ${book.format}\nPlot: ${book.plot}\nCharacters: ${book.characters}\nChapters:\n${(chapters ?? []).map((c) => `${c.number}. ${c.summary}`).join("\n")}`,
    });
    return new Response(stream, { headers });
  }

  if (body.kind === "image_prompts") {
    const target = String(body.target ?? "");
    if (target !== "characters" && target !== "cover" && !/^\d+$/.test(target)) {
      return new Response("Unknown request.", { status: 400 });
    }
    const { data: book } = await supabase
      .from("books")
      .select("id, title, genre, plot, characters, settings, format, target_length")
      .eq("student_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();
    if (!book) return new Response("No book found.", { status: 400 });
    const isComic = book.format === "comic";
    const about = `Title: ${book.title}\nGenre: ${book.genre}\nFormat: ${isComic ? "comic" : "novel"}\nPlot: ${book.plot}\nCharacters: ${book.characters}\nSettings: ${book.settings}`;

    const common = `The student will paste your prompts into a separate image-generating AI tool, then upload the pictures into their book. Write prompts, not story text.
Rules for every prompt:
- One prompt per numbered item, in a plain paragraph the student can copy. No markdown inside a prompt.
- Start every prompt with the same art-style line, so all pictures match. Choose a style that suits the genre (for example "Colourful children's comic style, clean ink lines, soft shading").
- Describe each character with the same fixed details every time (age, hair, clothes, colours), taken from the student's plan.
- Keep everything age-appropriate and kind. No real people, brands or copyrighted characters.
- Image tools write text badly, so ask for no words or letters in the picture, and leave room for speech bubbles where needed.
After the prompts, add one short tip for the student.`;

    let instructions: string;
    let input = about;
    if (target === "characters") {
      instructions = `${common}\nWrite one character-sheet prompt for each main character (at most 5): full body, plain background, front view, with a fixed description the student should reuse in later prompts. Under each prompt, add a line starting "Reuse:" with a one-sentence description of that character to paste into later prompts.`;
    } else if (target === "cover") {
      instructions = `${common}\nWrite 2 different cover picture prompts (portrait, 2:3) that show the main character and the story's mood without spoiling the ending. Leave clear empty space at the top for the title, which the student adds afterwards.`;
    } else {
      const { data: chapter } = await supabase
        .from("chapters")
        .select("number, summary, content")
        .eq("book_id", book.id)
        .eq("number", Number(target))
        .single();
      if (!chapter) return new Response("Chapter not found.", { status: 400 });
      if (!chapter.content.trim()) return new Response("This chapter has no writing yet.", { status: 400 });
      input = `${about}\n\nChapter ${chapter.number}${chapter.summary ? ` (${chapter.summary})` : ""}:\n${chapter.content.slice(0, 15000)}`;
      instructions = isComic
        ? `${common}\nThe chapter is written as a comic script with dialogue. Break it into panels in story order (at most 12 panels). For each panel give: "Panel N", one image prompt (setting, characters and their positions, action, expressions, camera angle), then a line "Speech:" listing who says what, so the student can add bubbles later. Keep each character's description identical in every panel.`
        : `${common}\nPick the 2 most exciting or important moments in this chapter and write one illustration prompt for each (landscape, 3:2). Say in one line before each prompt which moment it shows.`;
    }
    const stream = streamCoach({
      userId: user.id,
      kind: `image_prompts:${target === "characters" || target === "cover" ? target : "chapter"}`,
      maxTokens: isComic && /^\d+$/.test(target) ? 6000 : 3000,
      instructions,
      input,
    });
    return new Response(stream, { headers });
  }

  return new Response("Unknown request.", { status: 400 });
}
