import test from "node:test";
import assert from "node:assert/strict";
import {
  addMonthsClamped, nextDueDate, planLabel, parseAmount, normalizePhone, isDuplicatePayment,
  birthdayWithin, isRealDate, lastCompletedFinancialYear, retentionCutoff, isOverdue, isDueSoon, daysBetween, addDays, monthRange,
} from "../src/lib/fees-logic.ts";

test("month end clamps", () => {
  assert.equal(addMonthsClamped("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonthsClamped("2024-01-31", 1), "2024-02-29");
  assert.equal(addMonthsClamped("2026-11-30", 3), "2027-02-28");
  assert.equal(addMonthsClamped("2026-03-15", 12), "2027-03-15");
  assert.equal(addMonthsClamped("2026-12-10", 1), "2027-01-10");
  assert.equal(addMonthsClamped("2026-03-31", -18), "2024-09-30");
});

test("next due date stays on the billing cycle", () => {
  // due on the 1st, paid on the 11th: next is still the 1st
  assert.equal(nextDueDate({ dueDate: "2026-12-01", joinedAt: "2026-01-05" }, 1, "2026-12-11"), "2027-01-01");
  // first payment anchors on joined date, not today
  assert.equal(nextDueDate({ dueDate: null, joinedAt: "2026-12-18" }, 3, "2026-12-24"), "2027-03-18");
  // paying too little leaves the member overdue
  const d = nextDueDate({ dueDate: "2026-09-01", joinedAt: "2026-01-05" }, 1, "2026-12-24");
  assert.equal(d, "2026-10-01");
  assert.ok(isOverdue(d, "2026-12-24"));
  // last resort is today
  assert.equal(nextDueDate({ dueDate: null, joinedAt: null }, 1, "2026-12-24"), "2027-01-24");
});

test("plan labels", () => {
  assert.deepEqual([1, 3, 6, 12].map((m) => planLabel(m as 1)), ["Monthly", "Quarterly", "Half-Yearly", "Annual"]);
});

test("amount validation", () => {
  assert.equal(parseAmount("500"), 500);
  assert.equal(parseAmount(" 1,200 "), 1200);
  for (const bad of ["0", "-5", "12.5", "abc", "", null, undefined, "99999999999"]) assert.equal(parseAmount(bad), null, String(bad));
});

test("phone normalisation", () => {
  assert.equal(normalizePhone("+91 98765 43210"), "9876543210");
  assert.equal(normalizePhone("098765 43210"), "9876543210");
  assert.equal(normalizePhone("9876543210"), "9876543210");
  for (const bad of ["12345", "5876543210", "", null, "98765 4321O"]) assert.equal(normalizePhone(bad), null, String(bad));
});

test("duplicate payment guard", () => {
  const now = new Date("2026-12-24T10:00:10Z");
  const prev = { amount: 1000, method: "upi", paidAt: new Date("2026-12-24T10:00:05Z") };
  assert.equal(isDuplicatePayment(prev, { amount: 1000, method: "upi" }, now), true);
  assert.equal(isDuplicatePayment(prev, { amount: 1000, method: "cash" }, now), false);
  assert.equal(isDuplicatePayment(prev, { amount: 1200, method: "upi" }, now), false);
  assert.equal(isDuplicatePayment(prev, { amount: 1000, method: "upi" }, new Date("2026-12-24T10:00:16Z")), false);
  assert.equal(isDuplicatePayment(null, { amount: 1, method: "upi" }, now), false);
});

test("alerts windows", () => {
  assert.equal(isDueSoon("2026-12-27", "2026-12-24"), true);
  assert.equal(isDueSoon("2026-12-28", "2026-12-24"), false);
  assert.equal(isDueSoon("2026-12-23", "2026-12-24"), false);
  assert.equal(isOverdue("2026-12-24", "2026-12-24"), false);
  assert.equal(isOverdue(null, "2026-12-24"), false);
});

test("birthdays this week, across year end and leap day", () => {
  assert.equal(birthdayWithin("1990-12-27", "2026-12-24"), true);
  assert.equal(birthdayWithin("1990-12-31", "2026-12-24"), true);
  assert.equal(birthdayWithin("1990-01-02", "2026-12-30"), true);
  assert.equal(birthdayWithin("1990-06-01", "2026-12-24"), false);
  assert.equal(birthdayWithin("1992-02-29", "2027-02-25"), true);
  assert.equal(birthdayWithin(null, "2026-12-24"), false);
});

test("financial year and retention", () => {
  assert.deepEqual(lastCompletedFinancialYear(new Date("2026-12-24T05:00:00Z")), { start: "2025-04-01", end: "2026-03-31", label: "FY 2025-26" });
  assert.equal(lastCompletedFinancialYear(new Date("2027-02-10T05:00:00Z")).start, "2025-04-01");
  assert.equal(lastCompletedFinancialYear(new Date("2027-04-02T05:00:00Z")).start, "2026-04-01");
  assert.equal(retentionCutoff(new Date("2026-03-31T05:00:00Z")), "2024-09-30");
});

test("date helpers", () => {
  assert.equal(daysBetween("2026-12-24", "2026-12-31"), 7);
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
  assert.deepEqual(monthRange("2026-12-24"), { start: "2026-12-01", next: "2027-01-01" });
});

import { financialYearOf, yearsToArchive, canDeletePayment } from "../src/lib/fees-logic.ts";
import { toCsv } from "../src/lib/csv.ts";

test("financial year boundaries", () => {
  assert.equal(financialYearOf("2026-03-31").label, "FY 2025-26");
  assert.equal(financialYearOf("2026-04-01").label, "FY 2026-27");
  assert.deepEqual(financialYearOf("2026-12-24"), { start: "2026-04-01", end: "2027-03-31", label: "FY 2026-27" });
});

test("which years still need their CSV sent", () => {
  const now = new Date("2026-12-24T10:00:00+05:30"); // FY 2025-26 is the last closed year
  assert.deepEqual(yearsToArchive("2026-06-10", [], now), []); // first payment is in the open year
  assert.deepEqual(yearsToArchive(null, [], now), []);
  assert.deepEqual(yearsToArchive("2025-07-01", [], now).map((f) => f.label), ["FY 2025-26"]);
  assert.deepEqual(yearsToArchive("2025-07-01", ["FY 2025-26"], now), []);
  assert.deepEqual(yearsToArchive("2023-02-01", ["FY 2023-24"], now).map((f) => f.label), ["FY 2022-23", "FY 2024-25", "FY 2025-26"]);
  // the new year's job starts on 1 April
  assert.deepEqual(yearsToArchive("2025-07-01", ["FY 2025-26"], new Date("2027-04-01T09:00:00+05:30")).map((f) => f.label), ["FY 2026-27"]);
});

test("a payment is deleted only if old enough and its year was delivered", () => {
  const cutoff = retentionCutoff(new Date("2026-12-24T10:00:00+05:30")); // 2025-06-24
  assert.equal(cutoff, "2025-06-24");
  const sent = new Set(["FY 2024-25"]);
  assert.equal(canDeletePayment("2025-01-10", cutoff, sent), true);
  assert.equal(canDeletePayment("2025-01-10", cutoff, new Set()), false); // CSV not delivered: keep
  assert.equal(canDeletePayment("2025-06-24", cutoff, new Set(["FY 2025-26"])), false); // exactly 18 months: keep
  assert.equal(canDeletePayment("2025-07-01", cutoff, new Set(["FY 2025-26"])), false); // newer than cutoff: keep
  assert.equal(canDeletePayment("2025-04-02", cutoff, sent), false); // old enough, but FY 2025-26 not delivered
});

test("csv: BOM, quoting and formula safety", () => {
  const out = toCsv(["Name", "Note"], [["Asha, K", 'said "hi"'], ["=SUM(A1)", null], ["Ravi", 1500]]);
  assert.equal(out.charCodeAt(0), 0xfeff);
  assert.equal(out.slice(1), 'Name,Note\r\n"Asha, K","said ""hi"""\r\n\'=SUM(A1),\r\nRavi,1500\r\n');
});

test("amounts: commas only as thousands separators, no guessing at decimals", () => {
  assert.equal(parseAmount("1,500"), 1500);
  assert.equal(parseAmount("1,50,000"), 150000);
  assert.equal(parseAmount("₹ 2,000"), 2000);
  assert.equal(parseAmount("1500"), 1500);
  for (const bad of ["12,5", "1,5", "12,50", "1,,500", "1.5", "0", "-5", "abc", "", "10000001"]) assert.equal(parseAmount(bad), null, bad);
});
test("phones: letters are refused, +91 and 0 prefixes are removed", () => {
  assert.equal(normalizePhone("+91 98765 43210"), "9876543210");
  assert.equal(normalizePhone("098765 43210"), "9876543210");
  assert.equal(normalizePhone("98765 43210abc"), null);
  assert.equal(normalizePhone("12345"), null);
});
test("real dates only", () => {
  assert.equal(isRealDate("2028-02-29"), true);
  assert.equal(isRealDate("2026-02-29"), false);
  assert.equal(isRealDate("2026-02-31"), false);
  assert.equal(isRealDate("26-1-1"), false);
  assert.equal(isRealDate("2026-13-01"), false);
  assert.equal(isRealDate("2026-00-10"), false);
  assert.equal(isRealDate("2026-04-31"), false);
});
