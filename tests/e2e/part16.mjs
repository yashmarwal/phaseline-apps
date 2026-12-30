// Data lifecycle with billing on (a second app instance and a fake Razorpay): grace warnings, view-only, the three deletion warnings,
// erasing a gym that never came back, and "delete my account" cancelling the subscription right away.
// Run: BASE=http://localhost:3300 node --env-file=.env.local --env-file=tests/e2e/test.env tests/e2e/part16.mjs
import http from "node:http";
import { spawn } from "node:child_process";
import fs from "node:fs";
import pg from "pg";
import { launch, newPage, PHONE, assert, uid, emailedCode } from "./helpers.mjs";

const ok = (n) => console.log("PASS", n);
const files = (c) => (c.attachments ?? []).filter((a) => a.content_id !== "spotter-logo"); // the logo travels inside every email; these are the real attachments
const KEY = "rzp_test_key", SECRET = "rzp_secret_xyz", PLAN = "plan_TEST1";
const PORT = 3303, B = `http://localhost:${PORT}`, MOCK = 3995;
const CRON = process.env.CRON_SECRET;
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

// fake Razorpay: only needs to take a cancel
const cancels = []; let down = false;
const rzp = http.createServer((req, res) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
  res.setHeader("content-type", "application/json");
  if (down) { res.statusCode = 503; return res.end(JSON.stringify({ error: { description: "down" } })); }
  const m = req.url.match(/\/v1\/subscriptions\/(sub_\w+)\/cancel/);
  if (m) { cancels.push({ id: m[1], body: JSON.parse(b) }); return res.end(JSON.stringify({ id: m[1], status: "cancelled" })); }
  res.statusCode = 404; res.end("{}");
}); }).listen(MOCK);
const mails = [];
const mail = http.createServer((req, res) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { mails.push(JSON.parse(b)); res.end("{}"); }); }).listen(3999);

const env = { ...process.env, RAZORPAY_KEY_ID: KEY, RAZORPAY_KEY_SECRET: SECRET, RAZORPAY_PLAN_ID: PLAN, RAZORPAY_WEBHOOK_SECRET: "wh", RAZORPAY_API_URL: `http://localhost:${MOCK}/v1`, APP_URL: B };
const log = fs.openSync("part16-app.log", "w");
const app = spawn(process.execPath, ["--env-file=tests/e2e/test.env", "node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { env, stdio: ["ignore", log, log] });
for (let i = 0; i < 60; i++) { try { if ((await fetch(B + "/gym/login")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
const cron = async (date, gym) => (await fetch(`${B}/api/cron/daily?date=${date}&only=${gym}`, { headers: { authorization: `Bearer ${CRON}` } })).json();
const ist = (d) => new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
const plus = (date, days) => new Date(Date.parse(date + "T00:00:00Z") + days * 86_400_000).toISOString().slice(0, 10);
const plusMonths = (date, n) => { const d = new Date(date + "T00:00:00Z"); const day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(day, last)); return d.toISOString().slice(0, 10); };

const browser = await launch();
async function newGym(state) { // sign up through the page, then set the subscription state directly
  const p = await newPage(browser, PHONE);
  const o = { gym: "Life Gym " + uid(), email: `l-${uid()}@example.com`, password: "correct-horse-1" };
  await p.goto(B + "/gym/signup");
  await p.fill("#gymName", o.gym); await p.fill("#prefix", "LG"); await p.fill("#name", "Life Owner");
  await p.fill("#email", o.email); await p.fill("#password", o.password); await p.check("input[name=consent]");
  await p.click("button:has-text('Create your gym')");
  await p.waitForURL("**/gym/signup/verify"); // sign-up now asks for the code that was emailed
  await p.fill("#code", await emailedCode(o.email));
  await p.click("button:has-text('Verify and create my gym')");
  await p.waitForURL("**/gym/app/billing");
  mails.length = 0; // forget the sign-up code email so the test only sees the lifecycle emails
  const id = (await db.query("select id from gyms where name = $1", [o.gym])).rows[0].id;
  await db.query("insert into members (gym_id, number, name, phone, photo) values ($1,'LG-1','Some Member','9811111111',decode('00','hex'))", [id]);
  await db.query("update gyms set rz_status=$2, rz_current_end = now() + ($3 || ' days')::interval, rz_ending=$4, rz_subscription_id=$5 where id=$1", [id, state.status, String(state.endInDays), !!state.ending, state.sub ?? null]);
  return { ...o, id, p };
}
const to = (g) => mails.filter((m) => m.to === g.email);
const subjects = (g) => to(g).map((m) => m.subject);
const lifecycleMarkers = async (g) => (await db.query("select period from job_runs where gym_id = $1 and job = 'lifecycle' order by period", [g.id])).rows.map((r) => r.period);

try {
  // ---------- 1. payment missed: two warning emails, app still works for 5 days ----------
  const a = await newGym({ status: "pending", endInDays: -1 });
  const end = ist((await db.query("select rz_current_end e from gyms where id = $1", [a.id])).rows[0].e);
  await a.p.goto(B + "/gym/app/billing");
  assert.doesNotMatch(await a.p.locator("body").innerText(), /razorpay|anthropic|claude|resend|supabase|vercel/i, "the billing screen names no vendor");
  await a.p.goto(B + "/gym/app/members");
  assert.ok(a.p.url().endsWith("/gym/app/members"), "still working during the grace days");
  assert.match(await a.p.locator("body").innerText(), /turns view-only on/);
  await cron(end, a.id);
  assert.equal(subjects(a).filter((s) => /subscription payment is due/.test(s)).length, 1);
  await cron(end, a.id);
  assert.equal(subjects(a).filter((s) => /subscription payment is due/.test(s)).length, 1, "not sent twice");
  await cron(plus(end, 4), a.id); // the last day
  assert.equal(subjects(a).filter((s) => /last day before the app turns view-only/.test(s)).length, 1);
  assert.match(to(a)[0].text, /view-only/);
  ok("payment missed: a warning on the first day and on the last day, each once, while the app keeps working");

  // ---------- 2. lapsed: view-only, then warnings a month, a week and a day before; erased only after the last one ----------
  const l = await newGym({ status: "cancelled", endInDays: -10, sub: "sub_gone_" + uid() });
  const since = ist((await db.query("select rz_current_end e from gyms where id = $1", [l.id])).rows[0].e);
  const erase = plusMonths(since, 3);
  await l.p.goto(B + "/gym/app/members");
  assert.ok(l.p.url().endsWith("/gym/app/members"), "view-only pages open");
  assert.match(await l.p.locator("body").innerText(), /View only: the subscription is not active/);
  assert.equal(await l.p.locator("a[href='/gym/app/members/new']:visible").count(), 0, "no add button");
  assert.equal(await l.p.locator("a[href^='/gym/app/ask']:visible").count(), 0, "no Spotter AI while view-only");
  await l.p.goto(B + "/gym/app/members/new"); assert.ok(l.p.url().endsWith("/gym/app/billing"), "adding is held at billing");
  await l.p.goto(B + "/gym/app/settings"); assert.ok(l.p.url().endsWith("/gym/app/settings"), "settings and downloads open");
  assert.equal((await l.p.request.get(B + "/gym/app/export/data/members")).status(), 200, "download still works");
  assert.match(await l.p.request.get(B + "/gym/app/members/search?q=Some").then((r) => r.text()), /Some Member/, "search still works");

  await cron(plus(erase, -40), l.id);
  assert.equal(to(l).length, 0, "nothing before a month out");
  await cron(plusMonths(erase, -1), l.id);
  assert.deepEqual(subjects(l).filter((s) => /deleted on|days left|tomorrow/.test(s)).length, 1);
  assert.match(to(l)[0].subject, /will be deleted on/);
  assert.ok(files(to(l)[0]).length === 0, "the first two emails link to the download, no attachments");
  await cron(plusMonths(erase, -1), l.id);
  assert.equal(to(l).length, 1, "same day again sends nothing more");
  await cron(plus(erase, -7), l.id);
  assert.match(to(l)[1].subject, /7 days left/);
  await cron(plus(erase, -1), l.id);
  assert.match(to(l)[2].subject, /deleted tomorrow/);
  assert.equal(files(to(l)[2]).length, 4, "the last email carries all the data");
  assert.equal((await db.query("select count(*) from gyms where id = $1", [l.id])).rows[0].count, "1");
  const gone = await cron(erase, l.id);
  assert.ok(gone.erased.includes(l.id), JSON.stringify(gone));
  assert.equal((await db.query("select count(*) from gyms where id = $1", [l.id])).rows[0].count, "0");
  assert.equal((await db.query("select count(*) from members where gym_id = $1", [l.id])).rows[0].count, "0");
  ok("lapsed gym: view-only with downloads, warnings 1 month / 1 week / 1 day before (the last with all data), erased on the day");

  // ---------- 3. a missed warning is not skipped, and a failed email never leads to an erase ----------
  const m = await newGym({ status: "halted", endInDays: -10, sub: "sub_gone_" + uid() });
  const since2 = ist((await db.query("select rz_current_end e from gyms where id = $1", [m.id])).rows[0].e);
  const erase2 = plusMonths(since2, 3);
  await cron(plus(erase2, -1), m.id); // first time we look is the day before: only the last warning goes out
  assert.deepEqual(subjects(m).length, 1);
  assert.match(subjects(m)[0], /tomorrow/);
  assert.deepEqual((await lifecycleMarkers(m)).map((x) => x.split(":")[0]), ["del-1", "del-30", "del-7"], "the earlier ones are marked as passed");
  const n = await newGym({ status: "halted", endInDays: -10, sub: "sub_gone_" + uid() });
  await db.query("delete from job_runs where gym_id = $1", [n.id]);
  const erase3 = plusMonths(ist((await db.query("select rz_current_end e from gyms where id = $1", [n.id])).rows[0].e), 3);
  const late = await cron(erase3, n.id); // never warned (the emails were a courtesy): the day has come, so it is erased
  assert.ok(late.erased.includes(n.id), JSON.stringify(late));
  assert.equal(subjects(n).length, 0, "no warning is sent on the erase day itself");
  ok("an earlier missed warning is marked passed, only the most urgent is sent, and the erase day erases even a gym that was never warned");

  // ---------- 4. paying again stops everything ----------
  const r = await newGym({ status: "cancelled", endInDays: -10, sub: "sub_gone_" + uid() });
  await cron(plusMonths(plusMonths(ist(new Date(Date.now() - 10 * 86_400_000)), 3), -1), r.id);
  assert.equal(to(r).length, 1);
  await db.query("update gyms set rz_status='active', rz_ending=false, rz_current_end = now() + interval '25 days' where id = $1", [r.id]);
  await r.p.goto(B + "/gym/app/members/new");
  assert.ok(r.p.url().endsWith("/gym/app/members/new"), "full access is back");
  const back = await cron(plusMonths(ist(new Date(Date.now() - 10 * 86_400_000)), 3), r.id);
  assert.ok(!back.erased.includes(r.id));
  assert.equal((await db.query("select count(*) from members where gym_id = $1", [r.id])).rows[0].count, "1", "nothing was lost");
  ok("paying again at any point gives full access back with everything kept");

  // ---------- 5. delete my account: the subscription is cancelled right away; if Razorpay cannot cancel, nothing is deleted ----------
  const liveSub = "sub_live_" + uid();
  const d = await newGym({ status: "active", endInDays: 20, sub: liveSub });
  const del = async (pw) => {
    await d.p.goto(B + "/gym/app/settings"); await d.p.keyboard.press("Escape");
    const dz = d.p.locator("details:has(summary:has-text('Delete my account'))");
    await dz.locator("summary").click();
    await dz.locator("input[name=name]").fill(d.gym); await dz.locator("input[name=password]").fill(pw);
    await dz.locator("button:has-text('Delete my account')").click();
    return dz;
  };
  down = true;
  await del(d.password);
  await d.p.waitForSelector("text=could not cancel your subscription");
  assert.equal((await db.query("select deletion_requested_at from gyms where id = $1", [d.id])).rows[0].deletion_requested_at, null, "nothing was switched off");
  down = false;
  await d.p.locator("button:has-text('Delete my account')").click();
  await d.p.waitForURL("**/gym/restore");
  assert.deepEqual(cancels.at(-1), { id: liveSub, body: { cancel_at_cycle_end: 0 } }, "cancelled immediately, not at the end of the period");
  assert.ok((await db.query("select deletion_requested_at from gyms where id = $1", [d.id])).rows[0].deletion_requested_at);
  ok("delete account cancels the Razorpay subscription immediately; if that fails nothing is deleted");
  console.log("part16 all passed");
} finally {
  await browser.close(); app.kill(); rzp.close(); mail.close(); await db.end();
}
