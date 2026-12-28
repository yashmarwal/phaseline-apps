import test from "node:test";
import assert from "node:assert/strict";
import { feeMessage, waLink } from "../src/lib/whatsapp.ts";

const base = { name: "Aarav Sharma", number: "DF-1001", plan: "Monthly", last_amount: 1500, status: "active" };
const T = "2026-12-24";

test("overdue member gets a structured reminder with amount, plan and how late", () => {
  const m = feeMessage({ ...base, due_date: "2026-12-20" }, "Demo Fitness Club", T)!;
  assert.match(m, /^Hello Aarav,/);
  assert.match(m, /Your membership fee is overdue\./);
  assert.match(m, /Member no: DF-1001/);
  assert.match(m, /Amount: ₹1,500/);
  assert.match(m, /Was due on: 20 Dec 2026 \(4 days ago\)/);
  assert.ok(!m.includes("*") && !m.includes("—") && !/[\u{1F300}-\u{1FAFF}]/u.test(m), "no bold stars, no em dash, no emoji");
});

test("due soon, due today and never-paid members each get their own wording", () => {
  assert.match(feeMessage({ ...base, due_date: "2026-12-24" }, "G", T)!, /due today/);
  assert.match(feeMessage({ ...base, due_date: "2026-12-25" }, "G", T)!, /due in 1 day\./);
  const never = feeMessage({ ...base, due_date: null, last_amount: null, plan: null }, "G", T)!;
  assert.match(never, /have not received your membership fee yet/);
  assert.ok(!never.includes("Amount") && !never.includes("Plan") && !never.includes("due on"));
});

test("no reminder for paid up, paused or left members", () => {
  assert.equal(feeMessage({ ...base, due_date: "2027-01-30" }, "G", T), null);
  assert.equal(feeMessage({ ...base, due_date: "2026-12-01", status: "paused" }, "G", T), null);
  assert.equal(feeMessage({ ...base, due_date: null, status: "left" }, "G", T), null);
});

test("link is wa.me with the text encoded, or plain without text", () => {
  assert.equal(waLink("9800000000"), "https://wa.me/919800000000");
  assert.equal(waLink("9800000000", "Hi\n*x*"), "https://wa.me/919800000000?text=Hi%0A*x*");
});
