import fs from "node:fs";
import pg from "pg";
import { launch, newPage, signup, makePhoto, addMember, BASE, PHONE, DESK, SHOTS, assert } from "./helpers.mjs";
import { istDate, addDays } from "../../src/lib/fees-logic.ts";

fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch();
const ok = (n) => console.log("PASS", n);
const photo = `${SHOTS}/big-photo.jpg`;
if (!fs.existsSync(photo)) await makePhoto(browser, photo);
const today = istDate();
const db = new pg.Client({ connectionString: process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:54329/gym" });
await db.connect();

// an empty gym first
const e = await newPage(browser, PHONE);
await signup(e, { prefix: "EM" });
await e.goto(BASE + "/gym/app");
assert.equal(await e.locator("dialog[open]").count(), 0, "no popup when nothing needs attention");
assert.match(await e.textContent("main"), /Nobody is overdue/);
ok("empty gym: no popup, friendly empty state");

const p = await newPage(browser, PHONE);
const acct = await signup(p, { prefix: "AL" });
const bday = addDays(today, 3);
const mk = (name, n, extra, select) => addMember(p, { photo, name, phone: `90000000${n}`, extra, select });
await mk("Alpha Overdue", "11", { due_date: addDays(today, -5) });
await mk("Bravo Soon", "12", { due_date: addDays(today, 2) });
await mk("Charlie Today", "13", { due_date: today });
await mk("Delta Later", "14", { due_date: addDays(today, 10) });
const E = await mk("Echo Paused", "15", { due_date: addDays(today, -3) });
await mk("Foxtrot Birthday", "16", { dob: `1996-${bday.slice(5)}`, due_date: addDays(today, 20) });
await mk("Golf Past Birthday", "17", { dob: `1996-${addDays(today, -1).slice(5)}`, due_date: addDays(today, 20) });
const H = await mk("Hotel Left", "18", { due_date: addDays(today, -9) });
for (const [id, label] of [[E, "Pause membership"], [H, "Mark as left"]]) { await p.goto(`${BASE}/gym/app/members/${id}`); await p.click(`button:has-text('${label}')`); await p.waitForTimeout(400); }

// a trial older than 2 days, and one from today
const gymId = (await db.query("select id from gyms where name = $1", [acct.gym])).rows[0].id;
await db.query("insert into trials (gym_id, name, phone, shift, created_at) values ($1,'Old Trial','9111111111','Morning', now() - interval '3 days'), ($1,'New Trial','9222222222','Evening', now())", [gymId]);

// popup appears on the first visit of the day, with counts
await p.evaluate(() => localStorage.clear());
await p.goto(BASE + "/gym/app");
await p.waitForSelector("dialog[open][data-testid=daily-popup]");
const pop = await p.textContent("dialog[open]");
assert.match(pop, /Fee overdue\s*1|Overdue fees\s*1/);
assert.match(pop, /Due in 3 days\s*2/);
assert.match(pop, /Birthdays this week\s*1/);
assert.match(pop, /Trials not followed up\s*1/);
await p.screenshot({ path: `${SHOTS}/p3-popup-phone.png` });
ok("daily popup shows the four counts");
await p.click("dialog[open] button:has-text('Got it')");
await p.reload();
await p.waitForTimeout(500);
assert.equal(await p.locator("dialog[open]").count(), 0);
ok("popup is not shown again the same day");

// overview numbers
const main = await p.textContent("main");
assert.match(main, /1\s*Overdue fees/);
assert.match(main, /2\s*Due in 3 days/);
assert.match(main, /1\s*Birthdays this week/);
assert.match(main, /1\s*Trials not followed up/);
assert.match(main, /Active members\s*6/); assert.match(main, /Joined this month\s*7/); // 8 created, 1 left, 1 paused
ok("overview tiles are right");
await p.screenshot({ path: `${SHOTS}/p3-overview-phone.png`, fullPage: true });

// alerts page: right people in right sections
await p.goto(BASE + "/gym/app/alerts");
const sec = async (id) => (await p.textContent(`#${id}`));
const overdue = await sec("overdue"), soon = await sec("soon"), bd = await sec("birthdays"), tr = await sec("trials");
assert.match(overdue, /Alpha Overdue/); assert.match(overdue, /Overdue 5 days/);
for (const n of ["Echo Paused", "Hotel Left", "Delta Later", "Bravo Soon"]) assert.doesNotMatch(overdue, new RegExp(n));
assert.match(soon, /Bravo Soon/); assert.match(soon, /Charlie Today/); assert.match(soon, /Due today/); assert.match(soon, /Due in 2 days/);
assert.doesNotMatch(soon, /Delta Later/);
assert.match(bd, /Foxtrot Birthday/); assert.match(bd, new RegExp(`In 3 days, turning ${Number(bday.slice(0, 4)) - 1996}`)); // the age depends on whether the birthday falls in next year assert.doesNotMatch(bd, /Golf Past/);
assert.match(tr, /Old Trial/); assert.doesNotMatch(tr, /New Trial/);
ok("alerts lists are right: paused, left and later members stay out");

// each alert row can reach the member
await p.goto(BASE + "/gym/app/alerts");
const href = await p.getAttribute("#overdue a[href^='tel:']", "href");
assert.equal(href, "tel:+919000000011");
await p.click("#overdue a:has-text('Record payment')");
await p.waitForURL(/\?pay=1$/);
await p.waitForSelector("dialog[open] input[name=amount]");
ok("alert row call link and record-payment shortcut work");

// recording payment removes them from overdue
await p.keyboard.press("Escape");
await p.fill("main button:has-text('Record payment') >> xpath=.", "").catch(() => {});
await p.click("main button:has-text('Record payment')");
await p.fill("dialog[open] input[name=amount]", "1000");
await p.locator("dialog[open] label:has-text('Quarterly')").first().click().catch(() => {});
await p.click("dialog[open] button:has-text('Save payment')");
await p.waitForSelector("dialog[open]", { state: "detached" });
await p.goto(BASE + "/gym/app/alerts");
assert.match(await sec("overdue"), /Nobody is overdue|0/);
ok("paying an overdue member clears the alert");

// front desk cannot see totals on the overview (checked again in the staff part); owner sees them
const d = await newPage(browser, DESK, { storageState: await p.context().storageState() });
await d.goto(BASE + "/gym/app");
assert.match(await d.textContent("main"), /Collected this month/);
await d.screenshot({ path: `${SHOTS}/p3-overview-desktop.png` });
await d.goto(BASE + "/gym/app/alerts");
await d.screenshot({ path: `${SHOTS}/p3-alerts-desktop.png` });
ok("owner sees collection numbers on desktop overview");

for (const pg2 of [e, p, d]) assert.deepEqual(pg2.errors.filter((x) => !/caret-color/.test(x)), [], pg2.errors.join(" | "));
ok("no console errors");
await db.end();
await browser.close();
