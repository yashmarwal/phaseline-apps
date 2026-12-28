"use server";
import { createHash } from "node:crypto";
import { askClaudeUsage, type Turn } from "@/lib/ai";
import { ASK_SYSTEM, gymSnapshot, peopleFor, quickAnswer, scopeReply } from "@/lib/ask";
import { QUICK, SECTIONS, isQuick, maskQuestion, memberNumbers, pickSections, type Person } from "@/lib/spotter-logic";
import { audit } from "@/lib/audit";
import { allow } from "@/lib/ratelimit";
import { istDate } from "@/lib/fees-logic";
import { requireOwner } from "@/lib/session";
import { q } from "@/lib/db";

export type Chat = { q: string; a: string; people?: Person[] }[];
export type AskState = { chat: Chat; error?: string } | undefined;

// Same question, same gym data, no earlier chat: the same answer, so a repeat inside 5 minutes costs nothing. (Per server; a best-effort saving.)
const recent = new Map<string, { at: number; a: string; people: Person[] }>();
const TTL = 5 * 60_000;

export async function ask(prev: AskState, f: FormData): Promise<AskState> {
  const s = await requireOwner();
  const chat = prev?.chat ?? [];
  const today = istDate();

  // the four example buttons are answered from the data directly: instant, and no AI call at all
  const quick = String(f.get("quick") ?? "");
  if (isQuick(quick)) {
    const r = await quickAnswer(quick, s.gym.id, today);
    return { chat: [...chat, { q: QUICK[quick], a: r.text, people: await peopleFor(s.gym.id, today, r.about ?? []) }].slice(-20) };
  }

  const question = String(f.get("q") ?? "").trim().slice(0, 500);
  if (!question) return { chat, error: "Type a question first." };
  if (!(await allow(`ask:${s.gym.id}`, 30, 3600))) return { chat, error: "That is a lot of questions in an hour. Please try again a little later." };

  // only the parts of the gym's data this question needs (the last question counts too, so "and last month?" still works)
  const sections = pickSections(question, chat.map((c) => c.q));
  if (s.gym.shareQuestions) { // saved with names and numbers masked and nothing that says whose gym it is; emailed to Phaseline weekly, then deleted
    const names = (await q<{ name: string }>("select name from members where gym_id = $1", [s.gym.id])).map((m) => m.name);
    const masked = maskQuestion(question, names, s.gym.name);
    if (masked.length > 2) await q("insert into spotter_questions (question) values ($1)", [masked]).catch((e) => console.error("[ask] saving question failed", e));
  }
  const summary = await gymSnapshot(s.gym.id, s.gym.name, today, sections);

  const key = `${s.gym.id}|${question.toLowerCase()}|${createHash("sha1").update(summary).digest("hex")}`;
  const hit = chat.length === 0 ? recent.get(key) : undefined;
  if (hit && Date.now() - hit.at < TTL) return { chat: [{ q: question, a: hit.a, people: hit.people }] };

  // the summary is marked reusable, so follow-ups inside a few minutes read it back at a fraction of the price; the last 2 exchanges keep follow-ups working
  const messages: Turn[] = [{ role: "user", content: `Gym summary:\n${summary}`, cache: true }, { role: "assistant", content: "Got it. What would you like to know?" }];
  for (const c of chat.slice(-2)) messages.push({ role: "user", content: c.q }, { role: "assistant", content: c.a });
  messages.push({ role: "user", content: question });

  const r = await askClaudeUsage(ASK_SYSTEM, messages, 350);
  if (!r) return { chat, error: "Spotter AI could not answer right now. Please try again in a minute." };
  const a = scopeReply(r.text); // off-topic replies become the fixed refusal
  const people = await peopleFor(s.gym.id, today, memberNumbers(a).map((number) => ({ number }))); // members named in the answer get Call and WhatsApp buttons; phones are looked up here, never sent to the AI
  await audit(s, "ai.ask", { sections: sections.length === SECTIONS.length ? "all" : sections.join(","), ...r.usage }); // token counts only, never the question
  if (chat.length === 0) { if (recent.size > 200) recent.clear(); recent.set(key, { at: Date.now(), a, people }); }
  return { chat: [...chat, { q: question, a, people }].slice(-20) };
}
