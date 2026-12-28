// WhatsApp fee reminders: opened through a small route so member lists stay light.
// Run: BASE=http://localhost:3300 node --env-file=.env.local --env-file=tests/e2e/test.env tests/e2e/part13.mjs
import pg from "pg";
import { launch, newPage, signup, BASE, PHONE, assert } from "./helpers.mjs";
import { istDate, addDays } from "../../src/lib/fees-logic.ts";

const ok = (n) => console.log("PASS", n);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL }); await db.connect();
const browser = await launch();
const p = await newPage(browser, PHONE);
const acct = await signup(p, { prefix: "WA" });
const gym = (await db.query("select id from gyms where name = $1", [acct.gym])).rows[0].id;
const today = istDate();
const add = async (n, name, phone, due, status = "active") =>
  (await db.query(`insert into members (gym_id, number, name, phone, due_date, status, plan, last_amount, photo) values ($1,$2,$3,$4,$5,$6,'Monthly',1500,decode('52494646','hex')) returning id`, [gym, `WA-${n}`, name, phone, due, status])).rows[0].id;
const late = await add(1, "Late Larry", "9811100001", addDays(today, -5));
const paid = await add(2, "Paid Priya", "9811100002", addDays(today, 40));
const gone = await add(3, "Paused Paul", "9811100003", addDays(today, -9), "paused");
const never = await add(4, "Never Nina", "9811100004", null);

const cookie = (await p.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
const go = async (id, headers = { cookie }) => { const r = await fetch(`${BASE}/gym/app/members/${id}/remind`, { headers, redirect: "manual" }); return { status: r.status, to: r.headers.get("location") ?? "" }; };

const l = await go(late);
assert.equal(l.status, 302);
assert.ok(l.to.startsWith("https://wa.me/919811100001?text="), l.to);
const text = decodeURIComponent(l.to.split("?text=")[1]);
assert.match(text, /^Hello Late,/); assert.match(text, /overdue/); assert.match(text, /Was due on: .*\(5 days ago\)/); assert.match(text, new RegExp(acct.gym));
ok("overdue member: WhatsApp opens with the structured reminder");
assert.match(decodeURIComponent((await go(never)).to), /have not received your membership fee yet/);
ok("never paid: own wording");
for (const [id, who] of [[paid, "paid up"], [gone, "paused"]]) assert.equal((await go(id)).to, `https://wa.me/91${who === "paid up" ? "9811100002" : "9811100003"}`, who);
ok("paid up and paused members open a plain chat, no reminder text");
assert.equal((await go(late, {})).status, 401); assert.equal((await go("00000000-0000-0000-0000-000000000000")).status, 404);
ok("signed-out and unknown members are refused");

// the list links to the route, never carries the text itself
await p.goto(BASE + "/gym/app/members");
const hrefs = await p.locator("main a[href*='wa.me'], main a[href$='/remind']").evaluateAll((a) => a.map((x) => x.getAttribute("href")));
assert.ok(hrefs.some((h) => h === `/gym/app/members/${late}/remind`), "overdue row links to the reminder route");
assert.ok(hrefs.every((h) => !h.includes("text=")), "no message text inside list rows");
assert.ok(!hrefs.includes(`/gym/app/members/${paid}/remind`), "paid-up row has no reminder link");
ok("lists link to the reminder route only for members who owe");

// another gym cannot use it
const q = await newPage(browser, PHONE); await signup(q, { prefix: "WB" });
const other = (await q.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
assert.equal((await go(late, { cookie: other })).status, 404);
ok("another gym cannot open this member's reminder");
console.log("part13 all passed"); await db.end(); await browser.close();
