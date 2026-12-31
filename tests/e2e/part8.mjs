// Needs the dev server started with: ANTHROPIC_API_KEY, ANTHROPIC_API_URL=http://localhost:3998/v1/messages,
// NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, NODE_TLS_REJECT_UNAUTHORIZED=0 (local mock push service only).
// Run: node --env-file=.env.local tests/e2e/part8.mjs
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import crypto from "node:crypto";
import pg from "pg";
import { launch, newPage, signup, makePhoto, addMember, BASE, PHONE, DESK, SHOTS, assert, enterLoginCode } from "./helpers.mjs";

const ok = (n) => console.log("PASS", n);
const SCRATCH = process.env.SCRATCH || "C:/Users/yash/AppData/Local/Temp/claude/s/720454575313/scratchpad";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL }); await db.connect();

// ---- mocks: Anthropic (http 3998) and a push service (https 3997)
let aiMode = "ok"; const aiCalls = [];
const ai = http.createServer((req, res) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
  aiCalls.push({ key: req.headers["x-api-key"], body: JSON.parse(b) });
  if (aiMode !== "ok") { res.statusCode = 500; return res.end("{}"); }
  res.setHeader("content-type", "application/json"); const qn = JSON.parse(b).messages.at(-1).content; // like the real model: OK: when about the gym, OFF: when not, and sometimes forgets the marker
  const text = /capital of France/.test(qn) ? "OFF:" : /write a poem/.test(qn) ? "Here is a poem about gyms." : /poem, but OK/.test(qn) ? "OK: roses are red" : `OK: Answer to: ${qn}`;
  res.end(JSON.stringify({ content: [{ type: "text", text }], usage: { input_tokens: 1234, output_tokens: 56, cache_read_input_tokens: 1000 } }));
}); }).listen(3998);
let pushStatus = 201; const pushCalls = [];
const push = https.createServer({ key: fs.readFileSync(`${SCRATCH}/k.pem`), cert: fs.readFileSync(`${SCRATCH}/c.pem`) }, (req, res) => { const ch = []; req.on("data", (c) => ch.push(c)); req.on("end", () => {
  pushCalls.push({ url: req.url, headers: req.headers, size: Buffer.concat(ch).length }); res.statusCode = pushStatus; res.end();
}); }).listen(3997);

const browser = await launch();
const photo = `${SHOTS}/big-photo.jpg`;
if (!fs.existsSync(photo)) await makePhoto(browser, photo);
const owner = await newPage(browser, PHONE);
const acct = await signup(owner, { prefix: "PW", gym: "Pixel Gym " + Math.random().toString(36).slice(2, 6) });
const mAsha = await addMember(owner, { photo, name: "Asha Verma", phone: "9100000001", extra: { due_date: "2026-12-10" } });
const gymId = (await db.query("select id from gyms where name = $1", [acct.gym])).rows[0].id;

// ================= PWA =================
const cookies = await owner.context().cookies();
const auth = { cookie: cookies.map((c) => `${c.name}=${c.value}`).join("; ") };
let mf = await (await fetch(`${BASE}/manifest.webmanifest`, { headers: auth })).json();
assert.equal(mf.name, acct.gym); assert.equal(mf.start_url, "/gym/app"); assert.equal(mf.display, "standalone");
assert.ok(mf.icons.some((i) => i.sizes === "512x512" && i.purpose === "maskable"));
assert.match(mf.theme_color, /^#[0-9a-f]{6}$/i);
assert.equal((await fetch(`${BASE}/manifest.webmanifest`)).status, 404, "logged out: nothing to install");
const icon = Buffer.from(await (await fetch(`${BASE}/gym/icon/192`, { headers: auth })).arrayBuffer());
assert.equal(icon.subarray(1, 4).toString(), "PNG");
assert.equal(icon.readUInt32BE(16), 192); assert.equal(icon.readUInt32BE(20), 192);
assert.equal((await fetch(`${BASE}/gym/icon/100`)).status, 404);
ok("manifest carries the gym's own name and colour; icon is a real 192px PNG");
fs.writeFileSync(`${SHOTS}/p8-icon.png`, Buffer.from(await (await fetch(`${BASE}/gym/icon/512`, { headers: auth })).arrayBuffer()));

// service worker + offline
await owner.goto(BASE + "/gym/app");
await owner.evaluate(() => navigator.serviceWorker.ready);
await owner.reload();
await owner.waitForFunction(() => !!navigator.serviceWorker.controller);
await owner.click("nav:visible a:has-text('Members')"); await owner.waitForURL("**/members");
await owner.click(`main a:has-text('Asha Verma')`); await owner.waitForURL(/members\/[0-9a-f-]{36}$/);
await owner.waitForFunction(() => [...document.images].every((i) => i.complete));
await owner.click("nav:visible a:has-text('Payments')"); await owner.waitForURL("**/payments");
await owner.goto(BASE + "/gym/app/alerts"); // a full page load too
await owner.waitForTimeout(800);
const cached = await owner.evaluate(async () => (await (await caches.open("pl-pages-v1")).keys()).map((r) => new URL(r.url).pathname + new URL(r.url).search));
assert.ok(cached.some((u) => u.startsWith("/gym/app/members")), "members saved: " + cached.join(" "));
ok("pages you open are saved by the service worker");

await owner.context().setOffline(true);
await owner.evaluate(() => window.dispatchEvent(new Event("offline")));
await owner.waitForSelector("text=You are offline");
await owner.goto(BASE + "/gym/app/alerts");      // document load from the saved copy
assert.match(await owner.textContent("main"), /Alerts/);
await owner.waitForSelector("nav:visible");
await owner.click("nav:visible a:has-text('Payments')"); // visited only by tapping, saved as client data
await owner.waitForSelector("main h1:has-text('Payments')");
await owner.click("nav:visible a:has-text('Members')"); // client navigation while offline
await owner.waitForSelector("main h1:has-text('Members')");
await owner.click(`main a:has-text('Asha Verma')`);
await owner.waitForURL(new RegExp(mAsha));
assert.match(await owner.textContent("main"), /Asha Verma/);
await owner.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
ok("offline: saved pages and the member photo still open");
await owner.screenshot({ path: `${SHOTS}/p8-offline-phone.png` });
await owner.goto(BASE + "/gym/app/staff");
assert.match(await owner.textContent("body"), /You are offline/);
ok("offline: a page never opened says so plainly");
await owner.context().setOffline(false);
await owner.evaluate(() => window.dispatchEvent(new Event("online")));

// logging out deletes the saved copies
await owner.goto(BASE + "/gym/app"); await owner.click("button[aria-label^='Menu']"); await owner.waitForSelector("dialog.side[open]");
await owner.click("dialog.side button:has-text('Log out')");
await owner.waitForURL("**/gym/login");
assert.deepEqual(await owner.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith("pl-"))), []);
await owner.context().setOffline(true);
await owner.goto(BASE + "/gym/app/members").catch(() => {});
assert.doesNotMatch(await owner.textContent("body"), /Asha Verma/);
await owner.context().setOffline(false);
ok("log out erases the saved pages from the phone");

// ================= Push =================
const o2 = await newPage(browser, DESK);
await o2.goto(BASE + "/gym/login"); await o2.fill("#email", acct.email); await o2.fill("#password", acct.password); await o2.click("main form button"); await enterLoginCode(o2, acct.email);
await o2.waitForURL("**/gym/app");
const post = (page, body) => page.context().request.post(BASE + "/api/push/subscribe", { data: body });
const ecdh = crypto.createECDH("prime256v1"); ecdh.generateKeys();
const sub = { endpoint: "https://localhost:3997/push/abc", keys: { p256dh: ecdh.getPublicKey().toString("base64url"), auth: crypto.randomBytes(16).toString("base64url") } };
assert.equal((await post(o2, { ...sub, endpoint: "http://insecure.example/x" })).status(), 400);
assert.equal((await post(o2, { endpoint: sub.endpoint })).status(), 400);
assert.equal((await post(o2, sub)).status(), 204);
assert.equal((await post(o2, sub)).status(), 204, "subscribing twice keeps one row");
assert.equal((await db.query("select count(*) from push_subscriptions where gym_id=$1", [gymId])).rows[0].count, "1");
const anon = await browser.newContext();
assert.equal((await anon.request.post(BASE + "/api/push/subscribe", { data: sub })).status(), 403);
ok("push subscriptions: validated, stored once, owner only");
await o2.goto(BASE + "/gym/app/settings");
assert.match(await o2.textContent("main"), /Alerts on this phone/);

// the evening job pushes the overdue count
const SECRET = process.env.CRON_SECRET;
await fetch(`${BASE}/api/cron/daily?date=2026-12-24`, { headers: { authorization: `Bearer ${SECRET}` } });
assert.equal(pushCalls.length, 1, "one push for the one phone");
assert.match(pushCalls[0].headers.authorization, /^vapid t=.+, k=.+/);
assert.equal(pushCalls[0].headers["content-encoding"], "aes128gcm");
assert.ok(pushCalls[0].size > 40);
ok("daily job sends an encrypted, VAPID signed push to the owner's phone");

// a trial request pushes too; a gone phone (410) is forgotten
pushStatus = 410;
const v = await newPage(browser, PHONE);
const slug = (await db.query("select slug from gyms where id=$1", [gymId])).rows[0].slug;
await v.goto(`${BASE}/gym/t/${slug}`); await v.fill("#name", "Push Check"); await v.fill("#phone", "9666600000");
await v.click("label:has-text('Morning')"); await v.click("button:has-text('Book my free trial')"); await v.waitForSelector("[role=status]");
await new Promise((r) => setTimeout(r, 1500));
assert.equal(pushCalls.length, 2);
assert.equal((await db.query("select count(*) from push_subscriptions where gym_id=$1", [gymId])).rows[0].count, "0");
ok("new trial request pushes too; a 410 from the push service removes the dead phone");

// ================= Ask (AI) =================
await o2.goto(BASE + "/gym/app");
assert.match(await o2.textContent("aside"), /Spotter AI/);
await o2.goto(BASE + "/gym/app/ask");
assert.match(await o2.textContent("main h1"), /Spotter AI/);
assert.match(await o2.textContent("main"), /never changes anything/);
assert.match(await o2.textContent("main"), /only from your gym's own data/);
assert.match(await o2.textContent("main"), /sent to an AI service provider/);
await o2.fill("input[name=q]", "Who should I call first about fees?");
await o2.click("main form button:has-text('Ask')");
await o2.waitForSelector("main li:has-text('Answer to: Who should I call first'), main [role=alert]");
assert.equal(await o2.locator("main [role=alert]").count(), 0, await o2.locator("main [role=alert]").allTextContents().then(String) + " | ai calls: " + aiCalls.length);
const first = aiCalls.find((c) => c.body.messages.at(-1).content === "Who should I call first about fees?");
assert.equal(first.key, "test-key");
assert.match(first.body.system, /Read-only/);
assert.match(first.body.system, /Spotter AI/);
assert.match(first.body.system, /Answer only questions about this gym's own data/);
assert.equal(first.body.model, "claude-haiku-5-5", "Spotter AI runs on Claude Haiku");
const snapBlock = first.body.messages[0].content[0];
const snap = snapBlock.text;
assert.equal(snapBlock.cache_control.type, "ephemeral", "the gym summary is marked reusable, so follow-ups are read back cheaply");
assert.equal(first.body.max_tokens, 350);
assert.match(snap, /Asha Verma/);
assert.match(snap, /PW-1001/);
assert.doesNotMatch(snap, /9100000001|9666600000/, "phone numbers never leave the app");
assert.match(snap, /Overdue members/); assert.match(snap, /Members by status: active=/);
assert.doesNotMatch(snap, /Latest 30 payments|Last 12 months|Birthdays in the next|Joined this month/, "a question about fees sends only the fee data");
assert.match(snap, /Not included in this view: .*payments/);
assert.ok(!snap.includes('"number"') && !snap.includes("{"), "plain lines, not JSON with repeated field names");
assert.equal(first.body.messages.at(-1).content, "Who should I call first about fees?");
ok("ask: answers from a snapshot that has names and dates but no phone numbers");
await o2.fill("input[name=q]", "And who is next?");
await o2.click("main form button:has-text('Ask')");
await o2.waitForSelector("main li:has-text('Answer to: And who is next?')");
const second = aiCalls.find((c) => c.body.messages.at(-1).content === "And who is next?").body.messages.map((m) => m.content);
assert.ok(second.includes("Who should I call first about fees?") && second.includes("Answer to: Who should I call first about fees?"), "follow-up carries the earlier turn");
await o2.screenshot({ path: `${SHOTS}/p8-ask-desktop.png` });
ok("ask: follow-up questions keep the conversation");
const firstSnap = aiCalls.find((c) => c.body.messages.at(-1).content === "And who is next?").body.messages[0].content[0].text;
assert.equal(firstSnap, snap, "the same summary text on a follow-up, so the saved copy is reused");
await o2.fill("input[name=q]", "Show the latest payments"); await o2.click("main form button:has-text('Ask')");
await o2.waitForSelector("main li:has-text('Answer to: Show the latest payments')");
const pay = aiCalls.find((c) => c.body.messages.at(-1).content === "Show the latest payments").body.messages[0].content[0].text;
assert.match(pay, /Latest 30 payments/); assert.match(pay, /Overdue members/, "the earlier question's data stays for follow-ups");
assert.match(pay, /Asha Verma/, "payments carry names and numbers");
assert.doesNotMatch(pay, /9100000001/);
ok("ask: each question gets only the data it needs");
// the four example buttons answer from the data, with no AI call
const calls0 = aiCalls.length;
await o2.click("main button:has-text('Which birthdays are this week?')");
await o2.waitForSelector("main li:has-text('birthdays in the next 7 days'), main li:has-text('No birthdays')");
await o2.click("main button:has-text('Who should I call first about fees?')");
await o2.waitForSelector("main li:has-text('longest overdue')");
{ const last = o2.locator("main ol > li").last(); assert.match(await last.innerText(), /Asha Verma[\s\S]*PW-1001/);
  const row = last.locator("ul[aria-label='Members in this answer'] li").first();
  assert.match(await row.locator("a[href^='tel:']").getAttribute("href"), /^tel:\+91\d{10}$/, "call button");
  assert.match(await row.locator("a[aria-label^='WhatsApp']").getAttribute("href"), /^\/gym\/app\/members\/[0-9a-f-]+\/remind$/, "overdue member: WhatsApp opens the typed fee reminder"); }
assert.equal(aiCalls.length, calls0, "example buttons never call the AI");
assert.equal(await o2.inputValue("input[name=q]"), "", "the question box is untouched and ready");
ok("ask: the example buttons are answered by the app itself, no AI call");
// the same question again, from a fresh page, inside 5 minutes: remembered, no new AI call
await o2.goto(BASE + "/gym/app/ask");
const calls1 = aiCalls.length;
await o2.fill("input[name=q]", "Who should I call first about fees now?"); await o2.click("main form button:has-text('Ask')");
await o2.waitForSelector("main li:has-text('Answer to: Who should I call first about fees now?')");
await o2.goto(BASE + "/gym/app/ask");
await o2.fill("input[name=q]", "Who should I call first about fees now?"); await o2.click("main form button:has-text('Ask')");
await o2.waitForSelector("main li:has-text('Answer to: Who should I call first about fees now?')");
assert.equal(aiCalls.length, calls1 + 1, "the repeat was answered from memory");
ok("ask: a repeated question costs nothing");
await o2.goto(BASE + "/gym/app/activity");
assert.match(await o2.textContent("main"), /asked Spotter AI \(1234 tokens in, 56 out, 1000 read from the saved copy\)/);
assert.doesNotMatch(await o2.textContent("main"), /Who should I call/, "the question itself is never logged");
await o2.goto(BASE + "/gym/app/ask");
ok("ask: token use is logged, the question is not");
// only the gym's own data: off-topic gets the fixed refusal, never the model's own words
const refusal = /only answer questions about your gym's own data/;
for (const [qn, why] of [["What is the capital of France?", "model says OFF:"], ["Please write a poem about summer", "model forgot the marker"]]) {
  const before = await o2.locator("main ol li").count();
  await o2.fill("input[name=q]", qn); await o2.click("main form button:has-text('Ask')");
  await o2.waitForFunction((n) => document.querySelectorAll("main ol li").length > n, before);
  const last = await o2.locator("main ol li").last().innerText();
  assert.match(last, refusal, why); assert.doesNotMatch(last, /poem about gyms|OFF:|OK:/);
}
ok("ask: anything not about the gym's data gets the fixed refusal");
// a marker with nothing after it never shows an empty or raw reply
await o2.fill("input[name=q]", "poem, but OK"); await o2.click("main form button:has-text('Ask')");
await o2.waitForSelector("main li:has-text('roses are red')");
assert.doesNotMatch(await o2.locator("main ol li").last().innerText(), /OK:/);
ok("ask: the OK: marker is never shown to the owner");
aiMode = "fail";
await o2.fill("input[name=q]", "Anything?"); await o2.click("main form button:has-text('Ask')");
await o2.waitForSelector("main [role=alert]");
assert.match(await o2.textContent("main [role=alert]"), /could not answer/);
ok("ask: a failing AI service gives a calm message");

// front desk cannot see it
await o2.goto(BASE + "/gym/app/staff");
await o2.fill("#sname", "Desk"); await o2.fill("#semail", `d${Date.now()}@example.com`); await o2.fill("#spass", "desk-pass-123");
const deskEmail = await o2.inputValue("#semail");
await o2.click("button:has-text('Add front desk login')"); await o2.waitForSelector("main form [role=status]");
const desk = await newPage(browser, DESK);
await desk.goto(BASE + "/gym/login"); await desk.fill("#email", deskEmail); await desk.fill("#password", "desk-pass-123"); await desk.click("main form button"); await enterLoginCode(desk, deskEmail);
await desk.waitForURL("**/gym/app");
assert.doesNotMatch(await desk.textContent("aside"), /Ask/);
await desk.goto(BASE + "/gym/app/ask");
assert.equal(new URL(desk.url()).pathname, "/gym/app");
assert.equal((await desk.context().request.post(BASE + "/api/push/subscribe", { data: sub })).status(), 403);
ok("front desk: no Ask, no push subscribing");

for (const p of [o2, desk, v]) assert.deepEqual(p.errors.filter((e) => !/caret-color|Failed to load resource/.test(e)), [], "console errors");
ok("no console errors");
await browser.close(); ai.close(); push.close(); await db.end();
