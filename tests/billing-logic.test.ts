import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { hasAccess, canSubscribe, checkoutSignatureOk, webhookSignatureOk } from "../src/lib/billing-logic.ts";

const D = (s: string) => new Date(s);
const end = D("2026-06-10T00:00:00Z");

test("active gym keeps access through the paid period and 5 grace days", () => {
  assert.equal(hasAccess("active", end, D("2026-06-09T00:00:00Z")), true);
  assert.equal(hasAccess("active", end, D("2026-06-14T23:00:00Z")), true);
  assert.equal(hasAccess("active", end, D("2026-06-15T01:00:00Z")), false);
});
test("failed charge (pending) gets the same grace; with no paid period it gets none", () => {
  assert.equal(hasAccess("pending", end, D("2026-06-11T00:00:00Z")), true);
  assert.equal(hasAccess("pending", null, D("2026-06-11T00:00:00Z")), false);
});
test("cancelled, halted, expired and never-paid only work inside a period already paid for", () => {
  assert.equal(hasAccess("cancelled", end, D("2026-06-09T00:00:00Z")), true);
  assert.equal(hasAccess("cancelled", end, D("2026-06-10T00:00:01Z")), false);
  assert.equal(hasAccess("halted", end, D("2026-06-11T00:00:00Z")), false);
  for (const s of ["none", "created", "authenticated", "expired", "completed"]) assert.equal(hasAccess(s, null), false);
});
test("cannot subscribe while running or while a paid period is left", () => {
  assert.equal(canSubscribe("active", end, D("2026-07-01T00:00:00Z")), false);
  assert.equal(canSubscribe("cancelled", end, D("2026-06-05T00:00:00Z")), false);
  assert.equal(canSubscribe("cancelled", end, D("2026-06-11T00:00:00Z")), true);
  assert.equal(canSubscribe("none", null), true);
  assert.equal(canSubscribe("created", null), true);
  assert.equal(canSubscribe("halted", end, D("2026-06-20T00:00:00Z")), true);
});
test("signatures: right one passes, wrong, empty and different-length ones fail", () => {
  const h = (s: string, d: string) => createHmac("sha256", s).update(d).digest("hex");
  assert.equal(checkoutSignatureOk("k", "pay_1", "sub_1", h("k", "pay_1|sub_1")), true);
  assert.equal(checkoutSignatureOk("k", "pay_2", "sub_1", h("k", "pay_1|sub_1")), false);
  assert.equal(checkoutSignatureOk("k", "pay_1", "sub_1", ""), false);
  assert.equal(webhookSignatureOk("w", '{"a":1}', h("w", '{"a":1}')), true);
  assert.equal(webhookSignatureOk("w", '{"a":2}', h("w", '{"a":1}')), false);
  assert.equal(webhookSignatureOk("w", "x", "short"), false);
});

test("cancelled at period end ('ending'): works until the period ends with no grace, then can subscribe again", () => {
  assert.equal(hasAccess("active", end, D("2026-06-09T00:00:00Z"), true), true);
  assert.equal(hasAccess("active", end, D("2026-06-11T00:00:00Z"), true), false);
  assert.equal(canSubscribe("active", end, D("2026-06-09T00:00:00Z"), true), false);
  assert.equal(canSubscribe("active", end, D("2026-06-11T00:00:00Z"), true), true);
  assert.equal(canSubscribe("paused", null), false);
  assert.equal(canSubscribe("authenticated", null), false);
});
