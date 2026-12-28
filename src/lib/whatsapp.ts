import { daysBetween, isDueSoon, isOverdue } from "./fees-logic.ts";
import { fmtDate, inr } from "./format.ts";

type M = { name: string; number: string; plan: string | null; last_amount: number | null; due_date: string | null; status: string };

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** Active and overdue, due within 3 days, or never paid: the members a fee reminder is for. */
export function owes(m: Pick<M, "status" | "due_date">, today: string): boolean {
  if (m.status !== "active") return false;
  const due = m.due_date?.slice(0, 10) ?? null;
  return !due || isOverdue(due, today) || isDueSoon(due, today);
}

/**
 * The fee reminder the owner sends by WhatsApp, or null when this member owes nothing right now
 * (paid up, paused or left). The owner presses send; the app never messages anyone itself.
 * Plain text: no bold marks, no emoji.
 */
export function feeMessage(m: M, gym: string, today: string): string | null {
  if (!owes(m, today)) return null;
  const due = m.due_date?.slice(0, 10) ?? null;
  const overdue = isOverdue(due, today);

  const first = m.name.trim().split(/\s+/)[0];
  const headline = !due ? "We have not received your membership fee yet."
    : overdue ? "Your membership fee is overdue."
    : due === today ? "Your membership fee is due today."
    : `Your membership fee is due in ${days(daysBetween(today, due))}.`;
  const lines = [
    `Hello ${first},`,
    "",
    `This is a reminder from ${gym}.`,
    headline,
    "",
    `Member no: ${m.number}`,
    ...(m.plan ? [`Plan: ${m.plan}`] : []),
    ...(m.last_amount ? [`Amount: ${inr(m.last_amount)}`] : []),
    ...(due ? [`${overdue ? "Was due on" : "Due on"}: ${fmtDate(due)}${overdue ? ` (${days(daysBetween(due, today))} ago)` : ""}`] : []),
    "",
    "Please pay at the front desk. If you have already paid, please ignore this message.",
    "",
    "Thank you,",
    gym,
  ];
  return lines.join("\n");
}

export const waLink = (phone: string, text?: string | null) => `https://wa.me/91${phone}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
