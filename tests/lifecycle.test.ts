import test from "node:test";
import assert from "node:assert/strict";
import { viewOnlyFrom, eraseOn, dueWarnings, accountEraseOn, graceWarningsDue, trialStage, trialDaysLeft } from "../src/lib/lifecycle-logic.ts";

const D = (s: string) => new Date(s);
const base = { createdAt: D("2026-01-10T00:00:00Z"), ending: false };

test("view-only starts 5 days after a failed or unrenewed period, at once after a cancel, never while a payment is on its way", () => {
  assert.equal(viewOnlyFrom({ ...base, status: "active", end: D("2026-06-10T00:00:00Z") }), "2026-06-15");
  assert.equal(viewOnlyFrom({ ...base, status: "pending", end: D("2026-06-10T00:00:00Z") }), "2026-06-15");
  assert.equal(viewOnlyFrom({ ...base, status: "active", ending: true, end: D("2026-06-10T00:00:00Z") }), "2026-06-10");
  assert.equal(viewOnlyFrom({ ...base, status: "cancelled", end: D("2026-06-10T00:00:00Z") }), "2026-06-10");
  assert.equal(viewOnlyFrom({ ...base, status: "none", end: null }), "2026-01-10", "never paid: counted from sign-up");
  assert.equal(viewOnlyFrom({ ...base, status: "authenticated", end: null }), null);
  assert.equal(viewOnlyFrom({ ...base, status: "creating", end: null }), null);
});

test("erase day is 3 months after view-only, with warnings a month, a week and a day before", () => {
  assert.equal(eraseOn("2026-06-15"), "2026-09-15");
  assert.equal(eraseOn("2026-11-30"), "2027-02-28", "short month: clamped, never later than intended");
  assert.deepEqual(dueWarnings("2026-09-15", "2026-08-14"), []);
  assert.deepEqual(dueWarnings("2026-09-15", "2026-08-15"), ["del-30"]);
  assert.deepEqual(dueWarnings("2026-09-15", "2026-09-08"), ["del-30", "del-7"]);
  assert.deepEqual(dueWarnings("2026-09-15", "2026-09-14"), ["del-30", "del-7", "del-1"]);
  assert.deepEqual(dueWarnings("2026-09-15", "2026-09-15"), [], "on the erase day it is too late to warn");
});

test("account deletion: erased 30 days after asking", () => {
  assert.equal(accountEraseOn("2026-12-24"), "2027-01-23");
});

test("payment-grace warnings: one when the period ends, a second on the last day, none before or after", () => {
  assert.deepEqual(graceWarningsDue("2026-06-10", "2026-06-09"), []);
  assert.deepEqual(graceWarningsDue("2026-06-10", "2026-06-10"), ["grace-1"]);
  assert.deepEqual(graceWarningsDue("2026-06-10", "2026-06-13"), ["grace-1"]);
  assert.deepEqual(graceWarningsDue("2026-06-10", "2026-06-14"), ["grace-1", "grace-2"]);
  assert.deepEqual(graceWarningsDue("2026-06-10", "2026-06-15"), []);
});

test("free-trial requests: keep, ask after a month, delete 14 days later; kept ones stay; converted ones go a month after converting", () => {
  const t = (status: string, kept: boolean, created: string, converted: string | null = null) => ({ status, kept, created, converted });
  assert.equal(trialStage(t("new", false, "2026-12-10"), "2026-12-24"), "keep");
  assert.equal(trialStage(t("new", false, "2026-11-24"), "2026-12-24"), "ask");
  assert.equal(trialStage(t("new", false, "2026-11-10"), "2026-12-24"), "delete");
  assert.equal(trialStage(t("new", true, "2026-01-01"), "2026-12-24"), "keep");
  assert.equal(trialStage(t("converted", false, "2026-01-01", "2026-12-20"), "2026-12-24"), "keep");
  assert.equal(trialStage(t("converted", false, "2026-01-01", "2026-11-24"), "2026-12-24"), "delete");
  assert.equal(trialDaysLeft("2026-11-24", "2026-12-24"), 15);
});
