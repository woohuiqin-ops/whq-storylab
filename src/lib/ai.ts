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

export const REFUSAL_TEXT = "The writing coach can't help with this part. Please check with your teacher.";

export type CoachRequest = {
  userId: string;
  kind: string;
  instructions: string;
  input: string;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
};

/**
 * Streams the coach's answer as plain text. Hosting platforms cut off requests
 * that send nothing for about 10 seconds, so while the model is still thinking
 * we send a space every few seconds; the browser trims them.
 * onDone receives the full text once the answer is complete.
 */
export function streamCoach(req: CoachRequest, onDone?: (text: string) => Promise<void>) {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const heartbeat = setInterval(() => controller.enqueue(encoder.encode(" ")), 3000);
      let text = "";
      try {
        const stream = client.beta.messages.stream({
          model: MODEL,
          max_tokens: req.maxTokens ?? 4000,
          ...(SUPPORTS_FALLBACKS
            ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
            : {}),
          output_config: { effort: req.effort ?? "low" },
          system: `${BASE_RULES}\n\n${req.instructions}`,
          messages: [{ role: "user", content: req.input }],
        });
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            text += event.delta.text;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
          text = REFUSAL_TEXT;
          controller.enqueue(encoder.encode(`\n\n${REFUSAL_TEXT}`));
        }
        await createAdminClient().from("ai_usage").insert({
          user_id: req.userId,
          kind: req.kind,
          model: final.model,
          input_tokens: final.usage.input_tokens,
          output_tokens: final.usage.output_tokens,
        });
        if (onDone) await onDone(text.trim());
      } catch (error) {
        console.error("AI coach error", req.kind, error);
        controller.enqueue(
          encoder.encode("\n\n[The AI coach is not available right now. Please try again in a minute.]"),
        );
      } finally {
        clearInterval(heartbeat);
        controller.close();
      }
    },
  });
}
