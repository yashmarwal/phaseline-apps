// Pure rules for keeping Spotter AI to the gym's own data. No imports, so they run under node --test.

/** What the owner sees when Spotter AI is asked about anything but this gym's own data. Fixed text, not written by the model. */
export const SPOTTER_REFUSAL = "I can only answer questions about your gym's own data: members, fees, payments, expenses, birthdays and free trials. Try asking about one of those.";

/** The model must start every reply with OK: (answered from the snapshot) or OFF: (not about this gym's data). Anything else is treated as OFF. */
export function scopeReply(raw: string): string {
  const t = raw.trim();
  if (!/^OK:/i.test(t)) return SPOTTER_REFUSAL;
  return t.replace(/^OK:\s*/i, "").trim() || SPOTTER_REFUSAL;
}

// ---- sending fewer tokens: only the parts of the gym's data a question needs ----

export type Section = "fees" | "people" | "birthdays" | "trials" | "payments" | "money";
export const SECTIONS: Section[] = ["fees", "people", "birthdays", "trials", "payments", "money"];

const WORDS: Record<Section, RegExp> = {
  fees: /\b(fees?|dues?|overdue|unpaid|owes?|owing|pending|late|chase|remind\w*|call|collect\w*|defaulters?)\b/i,
  people: /\b(members?|joined?|joining|new|paused?|freeze|frozen|plans?|monthly|quarterly|half[- ]yearly|annual|yearly|left|active|inactive|how many|count)\b/i,
  birthdays: /\b(birthdays?|bdays?|turning|turns|born)\b/i,
  trials: /\b(trials?|enquir\w*|inquir\w*|leads?|walk[- ]?ins?)\b/i,
  payments: /\b(pay|paid|pays|payments?|receipts?|recent|latest|transactions?)\b/i,
  money: /\b(money|revenue|income|earn\w*|profit|loss|spent|spend\w*|expenses?|rent|bills?|salar\w*|cost\w*|upi|cash|collect\w*|month|months|monthly|year|week|compare\w*|total|totals|figures?|sales)\b/i,
};

/**
 * Which parts of the gym's data to send for this question. The last two questions count too, so a follow-up like
 * "and last month?" keeps the same data. Nothing recognised: the two most asked parts, fees and money.
 */
export function pickSections(question: string, earlier: string[] = []): Section[] {
  const text = [question, ...earlier.slice(-2)].join(" ");
  const hit = SECTIONS.filter((s) => WORDS[s].test(text));
  return hit.length ? hit : ["fees", "money"];
}

/** One line per row, columns split by |, so the same facts take far fewer tokens than JSON with repeated field names. */
export function table(title: string, cols: string[], rows: (string | number | null)[][]): string {
  if (!rows.length) return `${title}: none`;
  return `${title} (${cols.join("|")})\n${rows.map((r) => r.map((v) => v ?? "").join("|")).join("\n")}`;
}

/** The four example buttons answered straight from the database, with no AI call. */
export const QUICK = {
  call: "Who should I call first about fees?",
  month: "How did this month compare with last month?",
  birthdays: "Which birthdays are this week?",
  methods: "How much did we collect by UPI and cash this month?",
} as const;
export type QuickId = keyof typeof QUICK;
export const isQuick = (s: string): s is QuickId => Object.hasOwn(QUICK, s);

/** A member an answer is about, shown under the answer with Call and WhatsApp buttons. Looked up after the answer, so phone numbers never go to the AI. */
export type Person = { id: string; number: string; name: string; phone: string; due: string | null; status: string; owes: boolean; note?: string };

/** Member numbers like DF-1008 mentioned in a reply, first mention first, at most 8. */
export function memberNumbers(text: string): string[] {
  return [...new Set(text.match(/\b[A-Z]{1,8}-\d{1,8}\b/g) ?? [])].slice(0, 8);
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A question made safe to keep for training: member names, member numbers, phone numbers and email addresses are replaced
 * before anything is saved. Best effort: a name that is not in the gym's member list (or is badly misspelt) cannot be recognised.
 */
export function maskQuestion(question: string, names: string[], gymName = ""): string {
  const words = new Set<string>();
  for (const n of [...names, gymName]) {
    const t = n.trim();
    if (t.length >= 3) words.add(t);
    for (const part of t.split(/\s+/)) if (part.length >= 3) words.add(part);
  }
  let out = question.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]").replace(/\b[A-Z]{1,8}-\d{1,8}\b/g, "[member]").replace(/\+?\d(?:[\s-]?\d){6,}/g, "[number]");
  const list = [...words].sort((a, b) => b.length - a.length).map(esc);
  if (list.length) out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.join("|")})(?![\\p{L}\\p{N}])`, "giu"), "[member]");
  return out.replace(/\s+/g, " ").trim();
}
