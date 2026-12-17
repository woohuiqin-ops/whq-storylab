/** Calls the streaming coach route and reports the text as it arrives. */
export async function callCoach(body: unknown, onText: (text: string) => void): Promise<string> {
  const res = await fetch("/api/coach", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) {
    const message = (await res.text().catch(() => "")) || "The AI coach is not available right now. Please try again in a minute.";
    throw new Error(message);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    onText(text.trim());
  }
  return text.trim();
}
