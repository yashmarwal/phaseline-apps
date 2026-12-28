import test from "node:test";
import assert from "node:assert/strict";
import { SPOTTER_REFUSAL, scopeReply } from "../src/lib/spotter-logic.ts";

test("an OK: reply is shown without the marker", () => {
  assert.equal(scopeReply("OK: Three members are overdue."), "Three members are overdue.");
  assert.equal(scopeReply("  ok:   ₹4,000 this month "), "₹4,000 this month");
});

test("OFF:, no marker, empty or marker-only replies all become the fixed refusal", () => {
  for (const r of ["OFF:", "OFF: here is a recipe", "Paris is the capital of France.", "", "   ", "OK:", "ok:   ", "Sure! OK: yes"]) assert.equal(scopeReply(r), SPOTTER_REFUSAL, JSON.stringify(r));
});

test("the refusal is plain and names what Spotter AI can help with", () => {
  assert.match(SPOTTER_REFUSAL, /only answer questions about your gym's own data/);
  assert.ok(!SPOTTER_REFUSAL.includes("—"));
});

import { pickSections, table, QUICK, isQuick } from "../src/lib/spotter-logic.ts";

test("only the data a question needs is picked", () => {
  assert.deepEqual(pickSections("Who is overdue on fees?"), ["fees"]);
  assert.deepEqual(pickSections("Which birthdays are coming?"), ["birthdays"]);
  assert.deepEqual(pickSections("show the latest payments"), ["payments"]);
  assert.ok(pickSections("How much did we collect by UPI this month?").includes("money"));
  assert.deepEqual(pickSections("any free trial leads waiting?"), ["trials"]);
  assert.deepEqual(pickSections("How many members are paused?"), ["people"]);
});

test("a follow-up keeps the data of the question before it; unknown words fall back to fees and money", () => {
  assert.deepEqual(pickSections("and who is next?", ["Who is overdue on fees?"]), ["fees"]);
  assert.deepEqual(pickSections("and last month?", ["How much did we spend?"]).includes("money"), true);
  assert.deepEqual(pickSections("hello"), ["fees", "money"]);
  assert.deepEqual(pickSections("What is the capital of France?"), ["fees", "money"]);
});

test("lists are one short line per row, with no repeated field names", () => {
  const t = table("Overdue", ["number", "name", "days"], [["DF-1", "Asha", 3], ["DF-2", "Ravi", null]]);
  assert.equal(t, "Overdue (number|name|days)\nDF-1|Asha|3\nDF-2|Ravi|");
  assert.equal(table("Paused", ["number"], []), "Paused: none");
});

test("the four example buttons are known ids; anything else is not", () => {
  assert.deepEqual(Object.keys(QUICK), ["call", "month", "birthdays", "methods"]);
  assert.ok(isQuick("call") && !isQuick("toString") && !isQuick("") && !isQuick("drop table"));
});

test("member numbers are picked out of a reply, in order, once each", async () => {
  const { memberNumbers } = await import("../src/lib/spotter-logic.ts");
  assert.deepEqual(memberNumbers("Call DF-1008 first, then AB-7 and DF-1008 again. Not df-1 or 2026-12."), ["DF-1008", "AB-7"]);
  assert.deepEqual(memberNumbers("Nobody to call."), []);
  assert.equal(memberNumbers(Array.from({ length: 20 }, (_, i) => `XY-${i + 1}`).join(" ")).length, 8);
});

test("training questions: names, member numbers, phones and emails are masked", async () => {
  const { maskQuestion } = await import("../src/lib/spotter-logic.ts");
  const names = ["Rahul Kulkarni", "Ishaan Jadhav"];
  assert.equal(maskQuestion("When did Rahul Kulkarni last pay?", names), "When did [member] last pay?");
  assert.equal(maskQuestion("did rahul pay, and what about KULKARNI and ishaan?", names), "did [member] pay, and what about [member] and [member]?");
  assert.equal(maskQuestion("Call DF-1008 on 98765 43210 or +91-9876543210, mail a.b@x.in", names), "Call [member] on [number] or [number], mail [email]");
  assert.equal(maskQuestion("Who is overdue at Demo Fitness Club?", [], "Demo Fitness Club"), "Who is overdue at [member]?");
  assert.equal(maskQuestion("How much did we collect in March?", names), "How much did we collect in March?");
  assert.equal(maskQuestion("Is Rahulesh late?", names), "Is Rahulesh late?", "only whole words are masked");
});
