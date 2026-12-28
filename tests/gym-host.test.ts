import test from "node:test";
import assert from "node:assert/strict";
import { RESERVED, cleanLabel, trialUrl } from "../src/lib/gym-host.ts";

test("trial address is name.domain, https in production and http on localhost", () => {
  assert.equal(trialUrl("fitness-future", "phaseline.in"), "https://fitness-future.phaseline.in");
  assert.equal(trialUrl("demo", "localhost:3000"), "http://demo.localhost:3000");
});

test("no TRIAL_DOMAIN, or a name that phaseline.in already uses, gives no subdomain link", () => {
  assert.equal(trialUrl("demo", ""), null);
  assert.equal(trialUrl("demo", undefined), null);
  for (const r of ["www", "app", "omni", "gym"]) { assert.ok(RESERVED.includes(r)); assert.equal(trialUrl(r, "phaseline.in"), null); }
});

test("a web-address label never starts or ends with a hyphen", () => {
  assert.equal(cleanLabel("power-gym-and-fitness-studio-of-the-city-"), "power-gym-and-fitness-studio-of-the-city".slice(0, 40).replace(/-+$/, ""));
  assert.equal(cleanLabel("-abc--"), "abc");
  assert.equal(cleanLabel("a".repeat(80), 34).length, 34);
});
