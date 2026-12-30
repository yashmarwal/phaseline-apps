// Run with: node --env-file=.env.local tests/e2e/part5.mjs   (dev server must have RESEND_API_URL=http://localhost:3999/emails)
import fs from "node:fs";
import http from "node:http";
import pg from "pg";
import { launch, newPage, signup, makePhoto, addMember, BASE, PHONE, SHOTS, assert } from "./helpers.mjs";

const ok = (n) => console.log("PASS", n);
const SECRET = process.env.CRON_SECRET;
assert.ok(SECRET, "CRON_SECRET missing: run with --env-file=.env.local");
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

// mock Resend
let mode = "ok";
const calls = [];
const srv = http.createServer((req, res) => {
  let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
    const j = JSON.parse(b); calls.push({ auth: req.headers.authorization, ...j });
    res.statusCode = mode === "ok" ? 200 : 500; res.end("{}");
  });
}).listen(3999);

const cron = (date, secret = SECRET) => fetch(`${BASE}/api/cron/daily${date ? `?date=${date}` : ""}`, { headers: secret ? { authorization: `Bearer ${secret}` } : {} });

assert.equal((await cron(null, "")).status, 401);
assert.equal((await cron(null, "wrong")).status, 401);
ok("cron refuses a missing or wrong secret");

fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch();
const photo = `${SHOTS}/big-photo.jpg`;
if (!fs.existsSync(photo)) await makePhoto(browser, photo);
const p = await newPage(browser, PHONE);
const acct = await signup(p, { prefix: "RP" });
// due dates relative to today in India, so the test does not go stale: one member is overdue, one is due within 3 days
const inDays = (n) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + n * 86_400_000));
const dayOf = (n) => new Date(Date.now() + n * 86_400_000);
let monday = 4; while (new Date(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(dayOf(monday)) + "T00:00:00Z").getUTCDay() !== 1) monday++;
const tuesday = inDays(monday + 1);
monday = inDays(monday);
const m1 = await addMember(p, { photo, name: "Asha Verma", phone: "9100000001", extra: { due_date: inDays(-8) } });
const m2 = await addMember(p, { photo, name: "Ravi Nair", phone: "9100000002", extra: { due_date: inDays(2) } });
const gym = (await db.query("select id from gyms where name = $1", [acct.gym])).rows[0].id;
const pay = (member, amount, paidAt) => db.query("insert into payments (gym_id, member_id, amount, method, months, paid_at) values ($1,$2,$3,'cash',1,$4)", [gym, member, amount, paidAt]);
await pay(m1, 1200, new Date().toISOString());                 // today
await pay(m2, 900, "2025-01-10T10:00:00+05:30");                // FY 2024-25, older than 18 months
await pay(m1, 800, "2025-05-01T10:00:00+05:30");                // FY 2025-26, older than 18 months
await pay(m2, 700, "2025-08-01T10:00:00+05:30");                // FY 2025-26, newer than the cutoff
const count = async () => Number((await db.query("select count(*) from payments where gym_id = $1", [gym])).rows[0].count);
assert.equal(await count(), 4);
await db.query("insert into trials (gym_id, name, phone, shift) values ($1,'Trial Person','9222200000','Morning')", [gym]);

// run 1: the mail provider is down
// the calls below pass today as ?date so they run the whole job again each time (a plain call skips gyms it finished earlier today)
mode = "fail";
let r = await (await cron(inDays(0))).json();
assert.deepEqual(r.archived.filter((x) => x), r.archived);
assert.ok(!r.archived.some((x) => x), "nothing archived while mail fails");
assert.equal(await count(), 4, "nothing deleted when the yearly CSV was not delivered");
const arch = await db.query("select * from job_runs where gym_id = $1 and job = 'yearly-csv'", [gym]);
assert.equal(arch.rowCount, 0);
ok("mail provider down: no year is marked sent and no payment is deleted");

// the daily summary was still logged, counts only
const daily = (await db.query("select subject, body from email_log where gym_id = $1 and subject like '%today''s summary%'", [gym])).rows;
assert.equal(daily.length, 1);
const body = daily[0].body;
assert.match(body, /Collected today: ₹1,200 from 1 payment/);
assert.match(body, /Collected this month so far: ₹1,200/);
assert.match(body, /Fees overdue: 1/);
assert.match(body, /Fees due in the next 3 days: 1/);
assert.match(body, /New members today: 2/);
assert.match(body, /New free trial requests today: 1/);
assert.doesNotMatch(body, /Asha|Ravi|Trial Person|9100000001/);
assert.doesNotMatch(daily[0].subject + body, /—/);
ok("daily summary has the right counts and no names");

// run 2: mail works
mode = "ok"; calls.length = 0;
r = await (await cron(inDays(0))).json();
assert.equal(r.failed.length, 0);
const mine = calls.filter((c) => c.to === acct.email);
const csv = (c) => c.attachments?.find((x) => x.filename.endsWith(".csv"));
const yearly = mine.filter(csv);
// every email carries the logo inside it, and its html points at that attachment
assert.ok(mine.length > 0 && mine.every((c) => /src="cid:spotter-logo"/.test(c.html) && c.attachments.some((x) => x.content_id === "spotter-logo" && x.content.length > 1000)), "each email has the inline logo");
assert.deepEqual(yearly.map((c) => c.subject.split("for ")[1]).sort(), ["FY 2024-25", "FY 2025-26"]);
const csvOf = (fy) => Buffer.from(csv(yearly.find((c) => c.subject.endsWith(fy))).content, "base64").toString("utf8");
const a = csvOf("FY 2024-25"), b = csvOf("FY 2025-26");
assert.equal(a.charCodeAt(0), 0xfeff);
assert.match(a, /Ravi Nair/); assert.doesNotMatch(a, /Asha/);
assert.match(b, /Asha Verma/); assert.match(b, /700/);
assert.equal(yearly[0].auth, "Bearer test-key");
ok("each closed financial year is emailed as its own CSV with the right payments");
assert.equal(await count(), 2, "old payments gone, newer ones kept");
const left = (await db.query("select amount from payments where gym_id = $1 order by amount", [gym])).rows.map((x) => x.amount);
assert.deepEqual(left, [700, 1200]);
ok("payments older than 18 months deleted after their CSV was delivered; newer ones kept");

// run 3: nothing repeats
calls.length = 0;
r = await (await cron(inDays(0))).json();
assert.equal(calls.filter((c) => c.to === acct.email).length, 0, "no repeat emails");
assert.equal(r.deleted, 0);
assert.equal((await db.query("select count(*) from email_log where gym_id = $1 and subject like '%today''s summary%'", [gym])).rows[0].count, "1");
ok("running again the same day sends nothing twice");

// weekly report on a Monday (the first one at least 4 days away, so both members are overdue by then), and also its own daily summary
calls.length = 0;
const weeks = async () => Number((await db.query("select count(*) from email_log where gym_id = $1 and subject like '%your week%'", [gym])).rows[0].count);
const weeksBefore = await weeks(); // today may itself be a Monday, which already sent one
await cron(monday);
const week = (await db.query("select subject, body from email_log where gym_id = $1 and subject like '%your week%' order by created_at desc", [gym])).rows;
assert.equal(week.length, weeksBefore + 1);
assert.match(week[0].body, /To do next week:/);
assert.match(week[0].body, /Call the 2 members whose fee is overdue/);
assert.doesNotMatch(week[0].body, /Asha|Ravi/);
await cron(monday);
assert.equal(await weeks(), weeksBefore + 1);
await cron(tuesday); // a Tuesday
assert.equal(await weeks(), weeksBefore + 1, "no weekly report on a Tuesday");
ok("weekly report goes out once, on Mondays only, with next-week actions");

// trial notice goes to the owner
const t = await newPage(browser, PHONE);
const slug = (await db.query("select slug from gyms where id = $1", [gym])).rows[0].slug;
await t.goto(`${BASE}/gym/t/${slug}`);
await t.fill("#name", "Mail Check"); await t.fill("#phone", "9555500000");
await t.click("label:has-text('Evening')"); await t.click("button:has-text('Book my free trial')");
await t.waitForSelector("[role=status]");
await new Promise((x) => setTimeout(x, 1500));
assert.ok(calls.some((c) => c.to === acct.email && /New free trial request: Mail Check/.test(c.subject)), "trial notice reached the provider");
ok("owner gets an email for a new trial request");

await browser.close(); srv.close(); await db.end();
