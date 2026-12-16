import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { createAdminClient } from "@/lib/supabase/server";

const client = new Anthropic();
// Claude Haiku 5.5 is the lowest-cost model and the default. Set AI_MODEL to
// claude-sonnet-5-5 or claude-opus-5-5 for richer feedback at a higher cost.
const MODEL = process.env.AI_MODEL || "claude-haiku-5-5";
// Server-side refusal fallbacks are only offered on the larger models.
const SUPPORTS_FALLBACKS = /^claude-(opus|sonnet|fable)-/.test(MODEL);

const BASE_RULES = `You are a friendly writing coach inside StoryLab, an app where students (mostly under 18) plan and write their own novel or comic, one chapter a week.
Rules:
- Keep everything age-appropriate for teenagers: no sexual content, graphic violence, self-harm instructions or hateful content. If the student's work drifts there, gently steer it back.
- The book belongs to the student. Offer ideas, questions and examples, but never write the student's chapter for them.
- Be warm, specific and encouraging. Use simple, clear English.
- Use short paragraphs and bullet points. No headings larger than bold text.`;

type Effort = "low" | "medium" | "high";

/** Ask Claude for text. Records token usage for the teacher's cost view. */
export async function askCoach(opts: {
  userId: string;
  kind: string;
  instructions: string;
  input: string;
  effort?: Effort;
  maxTokens?: number;
}): Promise<string> {
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: opts.maxTokens ?? 4000,
    ...(SUPPORTS_FALLBACKS
      ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
      : {}),
    output_config: { effort: opts.effort ?? "low" },
    system: `${BASE_RULES}\n\n${opts.instructions}`,
    messages: [{ role: "user", content: opts.input }],
  });

  await createAdminClient()
    .from("ai_usage")
    .insert({
      user_id: opts.userId,
      kind: opts.kind,
      model: response.model,
      input_tokens: response.usage.input_tokens,
      output_tokens: response.usage.output_tokens,
    });

  if (response.stop_reason === "refusal") {
    return "The writing coach can't help with this part. Please check with your teacher.";
  }
  const text = response.content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("\n")
    .trim();
  return text || "The writing coach had nothing to add this time. Try asking again.";
}
