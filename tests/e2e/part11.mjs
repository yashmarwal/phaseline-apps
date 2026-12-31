// Razorpay billing, against a fake Razorpay (plans, subscriptions, cancel) and a second app instance with billing switched on.
// Run: BASE=http://localhost:3300 node --env-file=.env.local --env-file=tests/e2e/test.env tests/e2e/part11.mjs
import http from "node:http";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createHmac } from "node:crypto";
import pg from "pg";
import { launch, newPage, PHONE, DESK, assert, uid, emailedCode, enterLoginCode } from "./helpers.mjs";

const ok = (n) => console.log("PASS", n);
const KEY = "rzp_test_key", SECRET = "rzp_secret_xyz", WH = "wh_secret_abc", PLAN = "plan_TEST1";
const PORT = 3302, B = `http://localhost:${PORT}`, MOCK = 3996;
const hmac = (s, d) => createHmac("sha256", s).update(d).digest("hex");
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

// ---- fake Razorpay ----
const subs = new Map();
let down = false, created = 0, nextId = 1, delayMs = 0;
const calls = [];
const mock = http.createServer((req, res) => {
  let b = ""; req.on("data", (c) => (b += c)); req.on("end", async () => {
    const u = new URL(req.url, "http://x");
    if (delayMs && !u.pathname.startsWith("/__")) await new Promise((r) => setTimeout(r, delayMs));
    const send = (code, o) => { res.statusCode = code; res.setHeader("content-type", "application/json"); res.end(JSON.stringify(o)); };
    calls.push(`${req.method} ${u.pathname}`);
    if (u.pathname.startsWith("/__")) { // test controls
      const [, , id, action] = u.pathname.split("/");
      if (u.pathname === "/__/down") { down = u.searchParams.get("on") === "1"; return send(200, {}); }
      if (u.pathname === "/__/delay") { delayMs = Number(u.searchParams.get("ms")); return send(200, {}); }
      const s = subs.get(id); if (!s) return send(404, {});
      const end = Math.floor(Date.now() / 1000) + 30 * 86400;
      if (action === "pay") Object.assign(s, { status: "active", current_end: end, paid_count: s.paid_count + 1 });
      if (action === "fail") s.status = "pending";
      if (action === "halt") s.status = "halted";
      if (action === "expire") { s.current_end = Math.floor(Date.now() / 1000) - 10 * 86400; s.status = s.cancel_pending ? "cancelled" : "halted"; s.cancel_pending = false; }
      if (action === "authenticate") s.status = "authenticated";
      return send(200, s);
    }
    if (down) return send(503, { error: { description: "down" } });
    const auth = Buffer.from((req.headers.authorization ?? "").replace("Basic ", ""), "base64").toString();
    if (auth !== `${KEY}:${SECRET}`) return send(401, { error: { description: "bad key" } });
    if (req.method === "GET" && u.pathname === `/v1/plans/${PLAN}`) return send(200, { id: PLAN, period: "monthly", interval: 1, item: { amount: 49900, currency: "INR" } });
    if (req.method === "POST" && u.pathname === "/v1/subscriptions") {
      const j = JSON.parse(b); created++;
      assert.equal(j.plan_id, PLAN); assert.ok(j.notes.gym_id); assert.ok(!("trial" in j) && !j.start_at, "no trial, charge starts now");
      const id = `sub_${Date.now()}${nextId++}`; const s = { id, status: "created", current_end: null, paid_count: 0, short_url: `https://rzp.io/i/${id}` };
      subs.set(id, s); return send(200, s);
    }
    const m = u.pathname.match(/^\/v1\/subscriptions\/(sub_\d+)(\/cancel)?$/);
    if (m && subs.has(m[1])) {
      const s = subs.get(m[1]);
      if (m[2]) { assert.equal(JSON.parse(b).cancel_at_cycle_end, 1); s.cancel_pending = true; } // still "active" until the period ends; Razorpay's docs show no field for a waiting cancel, so the stub shows none
      return send(200, s);
    }
    send(404, { error: { description: "not found" } });
  });
}).listen(MOCK);
const ctl = (path) => fetch(`http://localhost:${MOCK}/__${path}`);

// ---- second app instance with billing on ----
const env = { ...process.env, RAZORPAY_KEY_ID: KEY, RAZORPAY_KEY_SECRET: SECRET, RAZORPAY_PLAN_ID: PLAN, RAZORPAY_WEBHOOK_SECRET: WH, RAZORPAY_API_URL: `http://localhost:${MOCK}/v1`, APP_URL: B };
const app = spawn(process.execPath, ["--env-file=tests/e2e/test.env", "node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { env, stdio: ["ignore", fs.openSync(process.env.APP_LOG || "part11-app.log", "w"), fs.openSync(process.env.APP_LOG || "part11-app.log", "a")] });
for (let i = 0; i < 60; i++) { try { if ((await fetch(B + "/gym/login")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
process.env.BASE = B; // helpers read BASE at import, so pages below use full URLs from B
const browser = await launch();

const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 150)); } throw new Error("timed out waiting: " + fn); };
const page = async (vp = PHONE) => newPage(browser, vp);
async function signupHere(p, opts) { // helpers.signup is tied to BASE, so do it here
  const o = { gym: "Bill Gym " + uid(), prefix: "BG", email: `b-${uid()}@example.com`, password: "correct-horse-1", ...opts };
  await p.goto(B + "/gym/signup");
  await p.fill("#gymName", o.gym); await p.fill("#prefix", o.prefix); await p.fill("#name", "Bill Owner");
  await p.fill("#email", o.email); await p.fill("#password", o.password); await p.check("input[name=consent]");
  await p.click("button:has-text('Create your gym')");
  await p.waitForURL("**/gym/signup/verify"); // sign-up now asks for the code that was emailed
  await p.fill("#code", await emailedCode(o.email));
  await p.click("button:has-text('Verify and create my gym')");
  await p.waitForURL("**/gym/app/billing");
  return o;
}
// stands in for Razorpay Checkout: the script is replaced by a stub that pays when the test says so
async function stubCheckout(p, { pay = true } = {}) {
  await p.exposeFunction("rzSign", (paymentId, subId) => hmac(SECRET, `${paymentId}|${subId}`));
  await p.exposeFunction("rzPaid", async (subId) => { if (pay) await ctl(`/${subId}/pay`); });
  await p.route("https://checkout.razorpay.com/**", (r) => r.fulfill({ contentType: "text/javascript", body: `
    window.__opened = (window.__opened||0);
    window.Razorpay = function(o){ this.o = o; window.__opts = o; };
    window.Razorpay.prototype.on = function(e, f){ if(e==='payment.failed') this.fail = f; };
    window.Razorpay.prototype.open = async function(){ window.__opened++;
      if (!${pay}) { this.fail && this.fail({error:{description:'Card declined'}}); return; }
      await window.rzPaid(this.o.subscription_id);
      const pid = 'pay_'+Math.random().toString(36).slice(2);
      this.o.handler({ razorpay_payment_id:pid, razorpay_subscription_id:this.o.subscription_id, razorpay_signature: await window.rzSign(pid, this.o.subscription_id) }); };
  ` }));
}
const gymRow = async (email) => (await db.query("select g.* from gyms g join users u on u.gym_id = g.id where u.email = $1", [email])).rows[0];
const webhook = (body, { secret = WH, id = `evt_${uid()}` } = {}) => { const raw = JSON.stringify(body); return fetch(B + "/api/razorpay/webhook", { method: "POST", headers: { "x-razorpay-signature": hmac(secret, raw), "x-razorpay-event-id": id }, body: raw }); };
const manifestStatus = async (pg) => (await fetch(B + "/manifest.webmanifest", { headers: { cookie: (await pg.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ") } })).status;
const evt = (type, subId) => ({ event: type, payload: { subscription: { entity: { id: subId } } } });

try {
  // 1. a new gym is held at billing until it pays; no trial
  const p = await page();
  const a = await signupHere(p);
  assert.match(await p.locator("main").innerText(), /Subscribe to start using the app/);
  assert.match(await p.locator("main").innerText(), /₹499 a month/, "price comes from the Razorpay plan");
  for (const path of ["/gym/app", "/gym/app/members", "/gym/app/payments", "/gym/app/settings", "/gym/app/members/new"]) {
    await p.goto(B + path);
    assert.ok(p.url().endsWith("/gym/app/billing"), `${path} is held at billing`);
  }
  ok("new gym is held at the billing page with the price from the plan, every other screen redirects");
  assert.equal(await manifestStatus(p), 404, "an unpaid gym cannot install the app");
  await p.click("button[aria-label^=Menu]");
  assert.equal(await p.locator("dialog.side[open] button:has-text('Install app')").count(), 0, "no Install app button before paying");
  await p.keyboard.press("Escape");

  // 2. data can always be downloaded
  const ex = await p.request.get(B + "/gym/app/export/members");
  assert.equal(ex.status(), 200);
  ok("members download still works while locked");

  // 3. subscribe: double click makes one subscription, checkout opens, payment unlocks
  await stubCheckout(p);
  await p.goto(B + "/gym/app/billing");
  const btn = p.locator("button:has-text('Subscribe')");
  await Promise.all([btn.dblclick(), new Promise((r) => setTimeout(r, 50))]).catch(() => {});
  await p.waitForSelector("text=Active", { timeout: 15000 }).catch(async (e) => { console.log("PAGE:", (await p.locator("main").innerText()).slice(0, 400), "ERRORS:", p.errors, "CALLS:", calls.slice(-8)); throw e; });
  assert.equal(created, 1, "a double click created one Razorpay subscription");
  assert.equal(await manifestStatus(p), 200, "once paid the app can be installed");
  assert.equal(await p.evaluate(() => window.__opened), 1, "Checkout opened once");
  const g1 = await gymRow(a.email);
  assert.equal(g1.rz_status, "active"); assert.ok(g1.rz_current_end > new Date());
  await p.goto(B + "/gym/app/members");
  assert.ok(p.url().endsWith("/gym/app/members"), "app unlocked after payment");
  ok("double click = one subscription, Checkout opens once, payment unlocks the app");

  // 4. billing page when active shows the date and cancel
  await p.goto(B + "/gym/app/billing");
  assert.match(await p.locator("main").innerText(), /Next charge/);
  assert.ok(await p.locator("button:has-text('Cancel subscription')").count());
  ok("active gym sees next charge date and a cancel button");

  const sub1 = g1.rz_subscription_id;

  // 6. webhooks
  assert.equal((await fetch(B + "/api/razorpay/webhook", { method: "POST", body: "{}" })).status, 400, "no signature");
  assert.equal((await webhook(evt("subscription.halted", sub1), { secret: "wrong" })).status, 400, "wrong signature");
  assert.equal((await gymRow(a.email)).rz_status, "active", "bad webhooks changed nothing");
  ok("webhook without or with a wrong signature is refused and changes nothing");

  await ctl(`/${sub1}/fail`);
  const eid = `evt_${uid()}`;
  assert.equal((await webhook(evt("subscription.pending", sub1), { id: eid })).status, 200);
  assert.equal((await gymRow(a.email)).rz_status, "pending");
  assert.equal((await (await webhook(evt("subscription.pending", sub1), { id: eid })).json()).duplicate, true, "same event id twice is recognised");
  await p.goto(B + "/gym/app/members");
  assert.ok(p.url().endsWith("/gym/app/members"), "failed charge: grace, still works");
  assert.match(await p.locator("main").innerText(), /did not go through/, "owner sees the banner");
  await p.goto(B + "/gym/app/billing");
  assert.match(await p.locator("main").innerText(), /Update payment method/);
  ok("failed charge: gym keeps working, owner sees a banner and a link to fix it, repeat webhook is recognised");

  // a late, old 'active' event must not undo the truth (Razorpay still says pending)
  await webhook(evt("subscription.activated", sub1));
  assert.equal((await gymRow(a.email)).rz_status, "pending", "state comes from Razorpay, not from the message");
  ok("a stale webhook cannot overwrite what Razorpay says now");

  // payment events without a subscription are ignored politely
  assert.equal((await (await webhook({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1" } } } })).json()).ignored, true);
  ok("events with no subscription are ignored");

  // webhook for an unknown subscription: fine, nothing happens
  subs.set("sub_999", { id: "sub_999", status: "active", current_end: 9999999999, paid_count: 1 });
  assert.equal((await (await webhook(evt("subscription.activated", "sub_999"))).json()).matched, false);
  ok("webhook for a subscription we do not know is accepted and ignored");

  // 7. Razorpay down: webhook says 500 so it is retried; the page still loads
  await ctl("/down?on=1");
  assert.equal((await webhook(evt("subscription.charged", sub1))).status, 500);
  await p.goto(B + "/gym/app/billing");
  assert.match(await p.locator("main").innerText(), /Billing/);
  await ctl("/down?on=0");
  ok("Razorpay down: webhook answers 500 for a retry, billing page still opens");

  // 8. recovery: pay again -> active, then cancel at cycle end keeps access
  await ctl(`/${sub1}/pay`);
  await webhook(evt("subscription.charged", sub1));
  assert.equal((await gymRow(a.email)).rz_status, "active");
  await p.goto(B + "/gym/app/billing");
  p.once("dialog", (d) => d.accept());
  await p.click("button:has-text('Cancel subscription')");
  await p.waitForSelector("section p.text-lg:has-text('Cancelled')", { timeout: 10000 }); // the page itself, not just the toast
  const gc = await gymRow(a.email);
  assert.equal(gc.rz_status, "active"); assert.equal(gc.rz_ending, true, "Razorpay still says active, we know it is ending");
  assert.equal(await p.locator("button:has-text('Cancel subscription')").count(), 0, "cancel button gone once cancelled");
  await p.goto(B + "/gym/app/members");
  assert.ok(p.url().endsWith("/gym/app/members"), "cancelled but paid period left: still works");
  assert.match(await p.locator("main").innerText(), /subscription ends on/);
  await p.goto(B + "/gym/app/billing");
  assert.equal(await p.locator("button:has-text('Subscribe')").count(), 0, "cannot subscribe again while the paid period runs");
  const mails = (await db.query("select subject from email_log where to_email = $1", [a.email])).rows.map((r) => r.subject);
  assert.ok(mails.includes("Your subscription is active") && mails.includes("Your subscription is cancelled") && mails.includes("We could not take your subscription payment"), "owner was emailed: " + mails.join(" | "));
  ok("cancel (Razorpay keeps it 'active' and shows no flag) keeps the gym working until the paid period ends, no double subscribe, owner is emailed at each change");

  // 8a. Razorpay's own dashboard ends the subscription and tells us nothing: opening Billing asks Razorpay and catches up
  await ctl(`/${sub1}/expire`);
  await db.query("update gyms set rz_synced_at = now() - interval '5 minutes' where id = (select gym_id from users where email = $1)", [a.email]);
  await p.goto(B + "/gym/app/billing");
  assert.equal((await gymRow(a.email)).rz_status, "cancelled", "the Billing page asked Razorpay and saw the change");
  await ctl(`/${sub1}/pay`);
  await webhook(evt("subscription.charged", sub1));
  assert.equal((await gymRow(a.email)).rz_status, "active");
  await fetch(`http://localhost:${MOCK}/v1/subscriptions/${sub1}/cancel`, { method: "POST", headers: { authorization: "Basic " + Buffer.from(`${KEY}:${SECRET}`).toString("base64") }, body: JSON.stringify({ cancel_at_cycle_end: 1 }) }); // the next step needs a waiting cancel again
  ok("a change made on Razorpay's side with no webhook shows up when Billing is opened");

  // 8b. a successful charge sends one branded receipt; a repeated delivery of the same event sends none
  const rid = `evt_${uid()}`, nowSec = Math.floor(Date.now() / 1000);
  const charged = { event: "subscription.charged", payload: { subscription: { entity: { id: sub1, current_start: nowSec, current_end: nowSec + 30 * 86400 } }, payment: { entity: { id: "pay_RCPT1", amount: 49900, currency: "INR", method: "upi", status: "captured", created_at: nowSec } } } };
  assert.equal((await webhook(charged, { id: rid })).status, 200);
  assert.equal((await webhook(charged, { id: rid })).status, 200);
  const receipts = async () => (await db.query("select subject from email_log where to_email = $1 and subject like 'Payment receipt:%'", [a.email])).rows;
  await until(async () => (await receipts()).length >= 1);
  await new Promise((r) => setTimeout(r, 1500));
  const rr = await receipts();
  assert.equal(rr.length, 1, "one receipt for one charge, even when the event arrives twice");
  assert.match(rr[0].subject, /^Payment receipt: ₹499 for /);
  ok("a charge emails the owner one payment receipt (repeat deliveries do not send another)");

  // 9. period ends -> locked, can subscribe again with a NEW subscription
  await ctl(`/${sub1}/expire`);
  await webhook(evt("subscription.cancelled", sub1));
  assert.equal((await gymRow(a.email)).rz_status, "cancelled");
  await p.goto(B + "/gym/app/members");
  assert.ok(p.url().endsWith("/gym/app/members"), "after the period ends the members list still opens (view only)");
  assert.match(await p.locator("body").innerText(), /View only: the subscription is not active/);
  assert.equal(await p.locator("a[href='/gym/app/members/new']:visible").count(), 0, "no way to add while view-only");
  await p.goto(B + "/gym/app/members/new");
  assert.ok(p.url().endsWith("/gym/app/billing"), "adding a member is held at billing");
  assert.match(await p.locator("main").innerText(), /app is paused/);
  const beforeCreated = created;
  await p.click("button:has-text('Subscribe again')");
  const g2 = await until(async () => { const r = await gymRow(a.email); return r.rz_subscription_id !== sub1 && r.rz_status === "active" ? r : null; });
  assert.equal(created, beforeCreated + 1);
  assert.notEqual(g2.rz_subscription_id, sub1);
  await webhook(evt("subscription.halted", sub1)); // the old one speaking again must not lock the new one
  assert.equal((await gymRow(a.email)).rz_status, "active");
  ok("lapsed gym is locked, can subscribe again, and the old subscription cannot touch the new one");

  // 10. front desk
  await p.goto(B + "/gym/app/staff");
  await p.fill("input[name=name]", "Desk"); await p.fill("input[name=email]", `d-${uid()}@example.com`); await p.fill("input[name=password]", "desk-pass-1234");
  const deskEmail = await p.inputValue("input[name=email]");
  await p.click("button:has-text('Add front desk login')");
  await p.waitForSelector("text=can now log in");
  const d = await page();
  await d.goto(B + "/gym/login"); await d.fill("#email", deskEmail); await d.fill("#password", "desk-pass-1234"); await d.click("button:has-text('Log in')"); await enterLoginCode(d, deskEmail);
  await d.waitForURL("**/gym/app");
  await d.goto(B + "/gym/app/billing");
  assert.match(await d.locator("main").innerText(), /Only the owner/);
  assert.equal(await d.locator("nav:visible a:has-text('Billing')").count(), 0, "billing is not in the front desk menu");
  await db.query("update gyms set rz_status='halted', rz_current_end = now() - interval '10 days' where id = $1", [g2.id]);
  await d.goto(B + "/gym/app/members");
  assert.ok(d.url().endsWith("/gym/app/members"), "front desk can still look at members while view-only");
  assert.match(await d.locator("body").innerText(), /Ask the owner to open Billing/);
  await d.goto(B + "/gym/app/members/new");
  assert.ok(d.url().endsWith("/gym/app/billing"));
  assert.match(await d.locator("main").innerText(), /Ask the owner/);
  const uuid = "00000000-0000-4000-8000-000000000000";
  assert.equal((await d.request.get(B + "/gym/app/members/search?q=Desk")).status(), 200, "member search still works while view-only");
  assert.equal((await d.request.get(B + "/gym/app/photo/" + uuid)).status(), 404, "photos still load while view-only (this id just does not exist)");
  assert.equal((await p.request.post(B + "/api/push/subscribe", { data: { endpoint: "https://example.com/x", keys: { p256dh: "a", auth: "b" } } })).status(), 403, "push signup is locked");
  ok("front desk never sees billing controls; when lapsed they can look but not change, are told to ask the owner, and push signup is locked");
  await db.query("update gyms set rz_status='active', rz_current_end = now() + interval '20 days' where id = $1", [g2.id]);

  // 11. failed card in Checkout shows the reason and allows another try
  const p2 = await page();
  const a2 = await signupHere(p2);
  await stubCheckout(p2, { pay: false });
  await p2.goto(B + "/gym/app/billing");
  await p2.click("button:has-text('Subscribe')");
  await p2.waitForSelector("text=Card declined");
  assert.equal((await gymRow(a2.email)).rz_status, "created");
  assert.ok(await p2.locator("button:has-text('Subscribe')").isEnabled(), "can try again");
  const n0 = created;
  await p2.click("button:has-text('Subscribe')");
  await p2.waitForSelector("text=Card declined");
  assert.equal(created, n0, "trying again within 30 minutes reuses the same subscription");
  await db.query("update gyms set rz_started_at = now() - interval '3 hours' where id = $1", [(await gymRow(a2.email)).id]);
  await p2.click("button:has-text('Subscribe')");
  await p2.waitForSelector("text=Card declined");
  assert.equal(created, n0, "even an old unpaid subscription is reused, so a late payment is never orphaned");
  ok("declined card shows the reason, and trying again (even hours later) reuses the same unpaid subscription");

  // 12. a forged checkout receipt cannot unlock a gym
  // swap the Checkout stub for one that hands back a made-up signature
  await p2.unroute("https://checkout.razorpay.com/**");
  await p2.route("https://checkout.razorpay.com/**", (r) => r.fulfill({ contentType: "text/javascript", body: `
    window.Razorpay = function(o){ this.o = o; }; window.Razorpay.prototype.on = function(){};
    window.Razorpay.prototype.open = function(){ this.o.handler({ razorpay_payment_id:'pay_forged', razorpay_subscription_id:this.o.subscription_id, razorpay_signature:'0'.repeat(64) }); };` }));
  await p2.goto(B + "/gym/app/billing");
  await p2.click("button:has-text('Subscribe')");
  await p2.waitForSelector("text=could not verify that payment");
  assert.equal((await gymRow(a2.email)).rz_status, "created", "a forged receipt changed nothing");
  await p2.goto(B + "/gym/app/members");
  assert.ok(p2.url().endsWith("/gym/app/billing"));
  ok("a forged Checkout receipt is refused and the gym stays locked");

  // 13. Checkout script cannot load (offline / blocked)
  const p3 = await page();
  await signupHere(p3);
  await p3.route("https://checkout.razorpay.com/**", (r) => r.abort());
  await p3.goto(B + "/gym/app/billing");
  await p3.click("button:has-text('Subscribe')");
  await p3.waitForSelector("text=Could not open the payment window");
  assert.ok(await p3.locator("button:has-text('Subscribe')").isEnabled());
  ok("payment window blocked: clear message, button works again");

  // 14. Razorpay down while subscribing
  await ctl("/down?on=1");
  const p4 = await page();
  await signupHere(p4);
  await p4.click("button:has-text('Subscribe')");
  await p4.waitForSelector("text=could not reach the payment service");
  await ctl("/down?on=0");
  ok("Razorpay down while subscribing: plain message, nothing broken");

  // 14b. a slow Razorpay must not freeze the rest of the app (the gym row is not held during the call)
  await ctl("/delay?ms=3500");
  const p5 = await page();
  const a5 = await signupHere(p5);
  await p5.route("https://checkout.razorpay.com/**", (r) => r.abort()); // never reach the real Razorpay from a test
  const slow = p5.click("button:has-text('Subscribe')");
  await new Promise((r) => setTimeout(r, 400));
  const t0 = Date.now();
  const other = await fetch(B + "/gym/login");
  const mine = await p5.request.get(B + "/gym/app/billing");
  const took = Date.now() - t0;
  assert.ok(other.ok && mine.ok() && took < 1500, `other pages stayed fast while Razorpay was slow (took ${took} ms)`);
  await db.query("insert into audit_log (gym_id, user_id, action) select g.id, u.id, 'x.test' from gyms g join users u on u.gym_id = g.id where u.email = $1", [a5.email]); // used to wait for the row lock
  assert.ok(Date.now() - t0 < 1500, "a write for the same gym did not wait for Razorpay");
  await slow; await ctl("/delay?ms=0");
  await p5.waitForSelector("text=could not open the payment window, text=Could not open the payment window", { timeout: 15000 }).catch(() => {});
  ok("slow Razorpay: other pages and writes for the same gym are not held up");

  // 15. daily job re-checks subscriptions (webhook never arrived)
  await ctl(`/${(await gymRow(a.email)).rz_subscription_id}/fail`);
  const cron = await (await fetch(`${B}/api/cron/daily`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })).json();
  assert.ok(cron.billing.checked >= 1, JSON.stringify(cron.billing)); // failures here are leftover gyms from earlier runs whose fake subscriptions no longer exist
  assert.equal((await gymRow(a.email)).rz_status, "pending", "the daily job picked up the change without a webhook");
  ok("daily job re-syncs subscriptions even if a webhook was lost");

  // 16. layouts and pages without errors on desktop too
  const dk = await page(DESK);
  await signupHere(dk);
  assert.equal(dk.errors.filter((e) => !/Failed to load resource|net::ERR/.test(e)).length, 0, dk.errors.join("\n"));
  ok("billing page on desktop has no console errors");

  // 17. 3300-style instance without Razorpay keys is untouched (billing off)
  const off = await fetch("http://localhost:3300/gym/login");
  assert.ok(off.ok);
  console.log("part11 all passed");
} finally {
  await browser.close(); app.kill(); mock.close(); await db.end();
}
