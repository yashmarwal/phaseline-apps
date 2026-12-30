// Data lifecycle on the normal test server (billing off): member delete, old unpaid members, old trial requests, log clean-up,
// expenses archived with payments, masked Spotter questions and their weekly email, delete account and restore.
// Run: BASE=http://localhost:3300 node --env-file=.env.local --env-file=tests/e2e/test.env tests/e2e/part15.mjs
import http from "node:http";
import pg from "pg";
import { launch, newPage, signup, BASE, PHONE, assert } from "./helpers.mjs";

const ok = (n) => console.log("PASS", n);
const files = (c) => (c.attachments ?? []).filter((a) => a.content_id !== "spotter-logo"); // the logo travels inside every email; these are the real attachments
const SECRET = process.env.CRON_SECRET;
assert.ok(SECRET, "CRON_SECRET missing");
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

// mock mail provider (3999) and mock Anthropic (3998)
const mails = []; let mailOk = true;
const mail = http.createServer((req, res) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { mails.push(JSON.parse(b)); res.statusCode = mailOk ? 200 : 500; res.end("{}"); }); }).listen(3999);
const ai = http.createServer((req, res) => { req.resume(); req.on("end", () => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ content: [{ type: "text", text: "OK: Fine." }], usage: { input_tokens: 10, output_tokens: 3 } })); }); }).listen(3998);

const cron = async (date, gym) => (await fetch(`${BASE}/api/cron/daily?date=${date}${gym ? `&only=${gym}` : ""}`, { headers: { authorization: `Bearer ${SECRET}` } })).json();
const day = (offset = 0) => new Date(Date.now() + 5.5 * 3600_000 + offset * 86_400_000).toISOString().slice(0, 10);
const today = day(0);
const nextMonday = (() => { let d = 0; while (new Date(day(d) + "T00:00:00Z").getUTCDay() !== 1) d++; return day(d); })();
const mailsTo = (to) => mails.filter((m) => m.to === to);

const browser = await launch();
const p = await newPage(browser, PHONE);
const acct = await signup(p, { prefix: "LC" });
const gym = (await db.query("select id from gyms where name = $1", [acct.gym])).rows[0].id;
const member = async (number, name, phone, { due = null, joined = null } = {}) =>
  (await db.query("insert into members (gym_id, number, name, phone, photo, due_date, joined_at) values ($1,$2,$3,$4,decode('00','hex'),$5, coalesce($6::date, (now() at time zone 'Asia/Kolkata')::date)) returning id", [gym, number, name, phone, due, joined])).rows[0].id;
const count = async (sql, args = [gym]) => Number((await db.query(sql, args)).rows[0].count);
const openDelete = async (scope) => { await scope.locator("details summary:has-text('Delete')").first().click(); };

try {
  // ---------- 1. delete a member for good ----------
  const mDel = await member("LC-1", "Delete Me", "9111111111");
  await member("LC-2", "Stay Here", "9222222222");
  await db.query("insert into payments (gym_id, member_id, amount, method, months) values ($1,$2,1500,'cash',1), ($1,$2,500,'upi',1)", [gym, mDel]);
  await p.goto(`${BASE}/gym/app/members/${mDel}`);
  await p.keyboard.press("Escape");
  await openDelete(p.locator("main"));
  assert.match(await p.locator("main").innerText(), /Their 2 payments \(₹2,000\) are deleted too/);
  await p.click("button:has-text('Yes, delete Delete Me')");
  await p.waitForURL("**/gym/app/members");
  assert.equal(await count("select count(*) from members where id = $1", [mDel]), 0);
  assert.equal(await count("select count(*) from payments where gym_id = $1"), 0, "their payments went with them");
  const log = (await db.query("select details from audit_log where gym_id = $1 and action = 'member.delete'", [gym])).rows[0].details;
  assert.deepEqual(log, { name: "Delete Me", number: "LC-1" }, "the log keeps the name and number only");
  ok("owner deletes a member: their payments go too, the log keeps name and number only");

  // ---------- 2. unpaid for months: ask the owner ----------
  const mKeep = await member("LC-3", "Keep Kiran", "9333333333", { due: day(-130), joined: day(-300) });
  const mGone = await member("LC-4", "Gone Gita", "9444444444", { due: day(-140), joined: day(-300) });
  await member("LC-5", "Recent Ravi", "9555555555", { due: day(-30), joined: day(-300) });
  await member("LC-6", "Never Nisha", "9666666666", { joined: day(-200) });
  await p.goto(`${BASE}/gym/app/alerts?show=stale`);
  await p.keyboard.press("Escape");
  const stale = await p.locator("#stale").innerText();
  assert.match(stale, /Keep Kiran/); assert.match(stale, /Gone Gita/); assert.match(stale, /Never Nisha/); assert.doesNotMatch(stale, /Recent Ravi/, "one month unpaid is not asked about");
  const row = (name) => p.locator("#stale > ul > li").filter({ hasText: name });
  await row("Keep Kiran").locator("button:has-text('Keep for now')").click();
  await p.waitForFunction(() => !document.querySelector("#stale")?.textContent?.includes("Keep Kiran"));
  assert.ok((await db.query("select keep_until from members where id = $1", [mKeep])).rows[0].keep_until, "kept members are left alone for a while");
  await openDelete(row("Gone Gita"));
  await row("Gone Gita").locator("button:has-text('Yes, delete')").click();
  await p.waitForFunction(() => !document.querySelector("#stale")?.textContent?.includes("Gone Gita"));
  assert.equal(await count("select count(*) from members where id = $1", [mGone]), 0);
  assert.equal(await count("select count(*) from members where gym_id = $1 and name = 'Keep Kiran'"), 1, "kept, not deleted");
  ok("members unpaid for 3+ months (and never paid) are listed: Keep hides them for 3 months, Delete removes them");

  // ---------- 3. old free-trial requests ----------
  const trial = (name, phone, ago, { status = "new", converted = null, kept = false } = {}) =>
    db.query("insert into trials (gym_id, name, phone, shift, status, created_at, converted_at, kept) values ($1,$2,$3,'Morning',$4, now() - ($5 || ' days')::interval, case when $6::int is null then null else now() - ($6 || ' days')::interval end, $7)", [gym, name, phone, status, ago, converted, kept]);
  await trial("Ask Keep", "9700000001", 40); await trial("Ask Delete", "9700000002", 41);
  await trial("Old Silent", "9700000003", 70); await trial("Fresh One", "9700000004", 5);
  await trial("Became Old", "9700000005", 90, { status: "converted", converted: 45 }); await trial("Became New", "9700000006", 90, { status: "converted", converted: 5 });
  await p.goto(`${BASE}/gym/app/trials`);
  await p.keyboard.press("Escape");
  const tr = await p.locator("main").innerText();
  assert.match(tr, /over a month old\. Delete it, or keep it\? If you do nothing it is deleted in \d+ days/);
  assert.equal((tr.match(/over a month old/g) ?? []).length, 2, "only the two month-old requests are asked about");
  const trow = (name) => p.locator("main li").filter({ hasText: name }).first();
  await trow("Ask Keep").locator("button:has-text('Keep it')").click();
  await p.waitForFunction(() => ((document.querySelector("main")?.textContent ?? "").match(/over a month old/g) ?? []).length === 1);
  await trow("Ask Delete").locator("button:has-text('Delete it')").click();
  await p.waitForFunction(() => !document.querySelector("main")?.textContent?.includes("Ask Delete"));
  const out = await cron(today, gym);
  assert.ok(out.lifecycle[gym]?.some((x) => x.startsWith("trials:")), JSON.stringify(out.lifecycle));
  const left = (await db.query("select name from trials where gym_id = $1 order by name", [gym])).rows.map((r) => r.name);
  assert.deepEqual(left, ["Ask Keep", "Became New", "Fresh One"], "unanswered and old converted ones are deleted; kept, recent and new ones stay");
  ok("old trial requests: owner is asked, Keep protects, Delete removes, unanswered ones and old converted ones are cleaned up by the daily job");

  // ---------- 4. old logs go, the yearly-archive records stay ----------
  await db.query("insert into audit_log (gym_id, action, created_at) values ($1,'old.entry', now() - interval '13 months'), ($1,'new.entry', now() - interval '11 months')", [gym]);
  await db.query("insert into email_log (gym_id, to_email, subject, body, created_at) values ($1,'a@example.com','old mail','x', now() - interval '13 months'), ($1,'a@example.com','new mail','x', now() - interval '11 months')", [gym]);
  await db.query("insert into job_runs (gym_id, job, period, ran_at) values ($1,'daily','2020-01-01', now() - interval '4 months'), ($1,'daily','2020-01-02', now() - interval '2 months'), ($1,'yearly-csv','FY 2019-20', now() - interval '30 months')", [gym]);
  await cron(today, gym);
  assert.equal(await count("select count(*) from audit_log where gym_id = $1 and action = 'old.entry'"), 0);
  assert.equal(await count("select count(*) from audit_log where gym_id = $1 and action = 'new.entry'"), 1);
  assert.equal(await count("select count(*) from email_log where gym_id = $1 and subject = 'old mail'"), 0);
  assert.equal(await count("select count(*) from email_log where gym_id = $1 and subject = 'new mail'"), 1);
  assert.equal(await count("select count(*) from job_runs where gym_id = $1 and job = 'daily' and period = '2020-01-01'"), 0, "job records older than 3 months go");
  assert.equal(await count("select count(*) from job_runs where gym_id = $1 and job = 'daily' and period = '2020-01-02'"), 1);
  assert.equal(await count("select count(*) from job_runs where gym_id = $1 and job = 'yearly-csv'"), 1, "yearly-archive records are kept: they prove a year was sent");
  ok("activity and email logs older than 12 months and job records older than 3 months are deleted; yearly-archive records stay");

  // ---------- 5. expenses are archived and cleaned like payments ----------
  const mPay = await member("LC-7", "Payer Pooja", "9777777777");
  await db.query("delete from job_runs where gym_id = $1 and job = 'yearly-csv'", [gym]);
  await db.query("insert into payments (gym_id, member_id, amount, method, months, paid_at) values ($1,$2,900,'cash',1,'2024-06-10T10:00:00+05:30')", [gym, mPay]);
  await db.query("insert into expenses (gym_id, spent_on, category, note, amount) values ($1,'2024-07-01','Rent','July rent',20000), ($1,'2026-01-05','Rent','recent',21000)", [gym]);
  mails.length = 0;
  const arch = await cron(today, gym);
  assert.ok(arch.archived.length >= 1, JSON.stringify(arch));
  const yearly = mails.find((m) => /payments and expenses for FY 2024-25/.test(m.subject));
  assert.ok(yearly, "yearly email names payments and expenses: " + mails.map((m) => m.subject).join(" | "));
  assert.deepEqual(files(yearly).map((a) => a.filename).sort(), ["expenses-FY-2024-25.csv", "payments-FY-2024-25.csv"]);
  assert.match(Buffer.from(yearly.attachments.find((a) => a.filename.startsWith("expenses")).content, "base64").toString(), /July rent,20000/);
  assert.equal(await count("select count(*) from expenses where gym_id = $1 and note = 'July rent'"), 0, "the archived old expense is deleted");
  assert.equal(await count("select count(*) from expenses where gym_id = $1 and note = 'recent'"), 1, "a recent expense stays");
  ok("old expenses are emailed with payments in the yearly CSV, then deleted after 18 months; recent ones stay");

  // ---------- 6. Spotter AI questions: masked, saved, opt-out, weekly email ----------
  await db.query("delete from spotter_questions");
  await p.goto(`${BASE}/gym/app/ask`);
  await p.keyboard.press("Escape");
  assert.match(await p.locator("main").innerText(), /Phaseline saves the questions you type here, with names, member numbers, phone numbers and emails removed/);
  const askQ = async (text) => { await p.fill("input[name=q]", text); await p.click("button:has-text('Ask')"); await p.waitForSelector("main ol > li", { timeout: 15000 }); };
  await askQ("When did Payer Pooja (LC-7, 9777777777, pooja@example.com) last pay at " + acct.gym + "?");
  const saved = (await db.query("select question from spotter_questions")).rows.map((r) => r.question);
  assert.equal(saved.length, 1);
  assert.doesNotMatch(saved[0], /Pooja|LC-7|9777777777|pooja@example|Payer/);
  assert.match(saved[0], /\[member\].*\[member\].*\[number\].*\[email\]/);
  assert.equal((await db.query("select column_name from information_schema.columns where table_name = 'spotter_questions' order by 1")).rows.map((r) => r.column_name).join(","), "created_at,id,question", "nothing in the table says whose gym it is");
  // opt out in settings
  await p.goto(`${BASE}/gym/app/settings`);
  await p.keyboard.press("Escape");
  await p.uncheck("input[name=share]");
  await p.locator("form:has(input[name=share]) button:has-text('Save')").click();
  await p.waitForTimeout(600);
  assert.equal((await db.query("select share_questions from gyms where id = $1", [gym])).rows[0].share_questions, false);
  await p.goto(`${BASE}/gym/app/ask`);
  await p.keyboard.press("Escape");
  assert.match(await p.locator("main").innerText(), /switched off sharing/);
  await askQ("How many members are overdue?");
  assert.equal(await count("select count(*) from spotter_questions", []), 1, "after opting out nothing more is saved");
  // weekly email, Mondays only
  mails.length = 0;
  const notMonday = day(0) === nextMonday ? day(1) : day(0);
  await cron(notMonday, gym);
  assert.equal(mailsTo("training@example.test").length, 0, "not sent on other days");
  mailOk = false;
  await cron(nextMonday, gym);
  assert.equal(await count("select count(*) from spotter_questions", []), 1, "if the email is not accepted the questions are kept");
  mailOk = true; mails.length = 0;
  const w = await cron(nextMonday, gym);
  assert.ok(w.training >= 1, JSON.stringify(w));
  const tm = mailsTo("training@example.test");
  assert.equal(tm.length, 1);
  const csv = Buffer.from(files(tm[0])[0].content, "base64").toString();
  assert.match(csv, /\[member\]/); assert.doesNotMatch(csv, /Pooja|9777777777|pooja@/); assert.doesNotMatch(tm[0].text + tm[0].subject, new RegExp(acct.gym));
  assert.equal(await count("select count(*) from spotter_questions", []), 0, "sent questions are deleted");
  assert.equal(await count("select count(*) from email_log where to_email = 'training@example.test' and body like '%questions from this week%'", []), 0, "the email text is not kept either");
  ok("Spotter AI questions are masked and saved only while sharing is on; Mondays they are emailed (no gym named) and then deleted; a failed send keeps them");

  // ---------- 7. delete the account, restore it, delete again, erase ----------
  await p.goto(`${BASE}/gym/app/settings`);
  await p.keyboard.press("Escape");
  const dz = p.locator("details:has(summary:has-text('Delete my account'))");
  await dz.locator("summary").click();
  await dz.locator("input[name=name]").fill(acct.gym); await dz.locator("input[name=password]").fill("wrong-password");
  await dz.locator("button:has-text('Delete my account')").click();
  await p.waitForSelector("text=That password is not right");
  assert.equal((await db.query("select deletion_requested_at from gyms where id = $1", [gym])).rows[0].deletion_requested_at, null);
  await dz.locator("input[name=name]").fill("Some other name"); await dz.locator("input[name=password]").fill(acct.password);
  await dz.locator("button:has-text('Delete my account')").click();
  await p.waitForSelector("text=Type the gym's name exactly");
  mails.length = 0;
  await dz.locator("input[name=name]").fill(acct.gym.toUpperCase());
  await dz.locator("button:has-text('Delete my account')").click();
  await p.waitForURL("**/gym/restore");
  assert.match(await p.locator("main").innerText(), /is switched off/);
  assert.ok((await db.query("select deletion_requested_at from gyms where id = $1", [gym])).rows[0].deletion_requested_at);
  const first = mails.find((m) => /your account is switched off/.test(m.subject));
  assert.ok(first, "owner is emailed");
  assert.deepEqual(files(first).map((a) => a.filename).sort(), [`expenses-all-data.csv`, `free-trials-all-data.csv`, `members-all-data.csv`, `payments-all-data.csv`], "all the data comes with it");
  assert.match(Buffer.from(first.attachments.find((a) => a.filename.startsWith("members")).content, "base64").toString(), /Keep Kiran/);
  for (const path of ["/gym/app", "/gym/app/members", "/gym/app/settings"]) { await p.goto(BASE + path); assert.ok(p.url().endsWith("/gym/restore"), `${path} is switched off`); }
  assert.equal((await p.request.get(`${BASE}/gym/app/export/members`)).status(), 403, "exports are off while switched off");
  const slug = (await db.query("select slug from gyms where id = $1", [gym])).rows[0].slug;
  assert.doesNotMatch(await (await fetch(`${BASE}/gym/t/${slug}`)).text(), /Preferred time|Request a free trial/i, "the public trial page is closed");
  await p.click("button:has-text('Restore my gym')");
  await p.waitForURL("**/gym/app");
  assert.equal((await db.query("select deletion_requested_at from gyms where id = $1", [gym])).rows[0].deletion_requested_at, null);
  assert.equal(await count("select count(*) from members where gym_id = $1"), 5, "everything is back as it was");
  ok("delete account: wrong password and wrong name are refused, all data is emailed, the gym is switched off, restore brings everything back");

  // erase: 30 days later, last email the day before, erase only after the last email went out
  await db.query("update gyms set deletion_requested_at = now() - interval '29 days' where id = $1", [gym]);
  mails.length = 0;
  const c1 = await cron(today, gym);
  assert.ok(c1.lifecycle[gym]?.includes("acct-final"), JSON.stringify(c1));
  const lastMail = mails.find((m) => /deleted tomorrow/.test(m.subject));
  assert.ok(lastMail && files(lastMail).length === 4, "last email carries all the data");
  assert.equal(await count("select count(*) from gyms where id = $1", [gym]), 1, "not erased the same day");
  mailOk = false; // the emails are a courtesy: even if the provider refuses everything, the erase day still erases
  await db.query("update gyms set deletion_requested_at = now() - interval '31 days' where id = $1", [gym]);
  const c2 = await cron(today, gym);
  assert.ok(c2.erased.includes(gym), JSON.stringify(c2));
  for (const t of ["members", "payments", "expenses", "trials", "users", "audit_log", "email_log"]) assert.equal(await count(`select count(*) from ${t} where gym_id = $1`), 0, `${t} erased`);
  ok("30 days after the request: last email with the data the day before, then everything is erased, even if emails are failing");
  console.log("part15 all passed");
} finally {
  await browser.close(); mail.close(); ai.close(); await db.end();
}
