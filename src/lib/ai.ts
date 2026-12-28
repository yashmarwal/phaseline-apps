import "server-only";

/** `cache: true` marks the end of the part that stays the same between questions (the gym summary), so a follow-up reads it back at a fraction of the price. */
export type Turn = { role: "user" | "assistant"; content: string; cache?: boolean };
export type Usage = { input: number; output: number; cached: number };
export const aiEnabled = () => !!process.env.ANTHROPIC_API_KEY;

const wire = (t: Turn) => ({ role: t.role, content: t.cache ? [{ type: "text", text: t.content, cache_control: { type: "ephemeral" } }] : t.content });

/** One Claude call with token counts. Returns null when no key is set or anything goes wrong, so callers just leave the AI part out. */
export async function askClaudeUsage(system: string, user: string | Turn[], maxTokens = 300): Promise<{ text: string; usage: Usage } | null> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  try {
    const r = await fetch(process.env.ANTHROPIC_API_URL || "https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5", max_tokens: maxTokens, thinking: { type: "disabled" }, system, messages: typeof user === "string" ? [{ role: "user", content: user }] : user.map(wire) }),
      signal: AbortSignal.timeout(25000),
    });
    if (!r.ok) {
      console.error("[ai] Claude call failed", r.status, (await r.text()).slice(0, 300));
      return null;
    }
    const j = await r.json();
    const text = (j.content?.find((b: { type: string }) => b.type === "text")?.text as string | undefined)?.trim();
    if (!text) {
      console.error("[ai] Claude reply had no text", j.stop_reason, JSON.stringify(j.content)?.slice(0, 200));
      return null;
    }
    const u = j.usage ?? {};
    return { text, usage: { input: Number(u.input_tokens) || 0, output: Number(u.output_tokens) || 0, cached: Number(u.cache_read_input_tokens) || 0 } };
  } catch (e) {
    console.error("[ai] Claude call error", e instanceof Error ? e.message : e);
    return null;
  }
}

export async function askClaude(system: string, user: string | Turn[], maxTokens = 300): Promise<string | null> {
  return (await askClaudeUsage(system, user, maxTokens))?.text ?? null;
}
