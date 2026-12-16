export type PlanField = "title" | "plot" | "characters" | "settings" | "outline";

export type Plan = {
  format: "novel" | "comic";
  title: string;
  genre: string;
  plot: string;
  characters: string;
  settings: string;
  chapter_count: number;
  target_length: number;
  start_date: string | null;
  outline: string[]; // one-line summary per chapter
};

export const FIELD_HELP: Record<PlanField, string> = {
  title: "Suggest 5 possible titles that fit the student's story so far, each with a one-line reason.",
  plot: "Help the student strengthen the plot: ask 2 or 3 questions about gaps, and suggest 3 ideas (a twist, a stronger conflict, a clearer ending). Keep it to their story.",
  characters: "Help the student develop their characters: for each main character, suggest one way to make their goal, flaw or appearance clearer. Suggest one new supporting character idea.",
  settings: "Suggest ways to make the settings vivid: sights, sounds, rules of the world, and one new place the story could visit.",
  outline: "Suggest a chapter-by-chapter outline with exactly the number of chapters the student chose, one line each, that follows their plot. Label lines 'Chapter 1:', 'Chapter 2:' and so on.",
};

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
