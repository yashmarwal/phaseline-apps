// Database behaviour: lots of data, many things at once, and the database going away and coming back.
// Needs a production server on BASE (default :3300) and a built app (npm run build).
// Run: node --env-file=.env.local --env-file=tests/e2e/test.env tests/e2e/part9.mjs
import fs from "node:fs";
import net from "node:net";
import { spawn } from "node:child_process";
import pg from "pg";
import { launch, newPage, signup, makePhoto, BASE, PHONE, DESK, SHOTS, assert } from "./helpers.mjs";
import { istDate } from "../../src/lib/fees-logic.ts";

const ok = (n) => console.log("PASS", n);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL }); await db.connect();
const browser = await launch();
const photo = `${SHOTS}/big-photo.jpg`;
if (!fs.existsSync(photo)) await makePhoto(browser, photo);
const today = istDate();

// ---------------------------------------------------------------- big gym
const owner = await newPage(browser, DESK);
const acct = await signup(owner, { prefix: "LD" });
const gym = (await db.query("select id, slug from gyms where name = $1", [acct.gym])).rows[0];
const N = 5000;
await db.query(
  `insert into members (gym_id, number, name, phone, dob, due_date, status, plan, last_amount, photo, photo_type, joined_at)
   select $1, 'LD-' || (1000 + g), 'Member ' || g, (9000000000 + g)::text, date '1990-01-01' + (g % 365), ($2::date) + ((g % 90) - 60), 'active', 'Monthly', 1500,
          decode('52494646', 'hex'), 'image/webp', $2::date - (g % 700)
   from generate_series(1, $3) g`, [gym.id, today, N]);
await db.query("update gyms set member_counter = $2 where id = $1", [gym.id, N]);
await db.query(
  `insert into payments (gym_id, member_id, amount, method, months, paid_at)
   select $1, m.id, 1000 + (g % 7) * 100, 'upi', 1, now() - (g % 360) * interval '1 day' - (g % 24) * interval '1 hour'
   from generate_series(1, 20000) g join members m on m.gym_id = $1 and m.number = 'LD-' || (1000 + 1 + (g % $2))`, [gym.id, N]);
await db.query("insert into expenses (gym_id, spent_on, category, amount) select $1, current_date - (g % 300), 'Rent', 500 from generate_series(1, 2000) g", [gym.id]);
const truth = (await db.query(
  `select count(*) filter (where due_date < $2) overdue, count(*) filter (where due_date between $2 and $2::date + 3) soon from members where gym_id = $1`, [gym.id, today])).rows[0];
assert.ok(Number(truth.overdue) > 200, "test data has more overdue members than the list cap");
ok(`seeded ${N} members, 20000 payments, 2000 expenses (${truth.overdue} overdue)`);

const cookies = (await owner.context().cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
const get = async (path, base = BASE) => { const t = Date.now(); const r = await fetch(base + path, { headers: { cookie: cookies }, redirect: "manual" }); const body = await r.text(); return { status: r.status, ms: Date.now() - t, body }; };

for (const [path, max] of [["/gym/app", 1500], ["/gym/app/members", 1500], ["/gym/app/members?q=Member%204999", 1000], ["/gym/app/members?filter=unpaid", 1500], ["/gym/app/payments", 1500], ["/gym/app/alerts", 1500], ["/gym/app/reports", 1500], ["/gym/app/expenses", 1500], ["/gym/app/members/search?q=mem", 800]]) {
  await get(path); // warm
  const r = await get(path);
  assert.equal(r.status, 200, path);
  assert.ok(r.ms < max, `${path} took ${r.ms} ms (limit ${max})`);
  console.log(`   ${path} ${r.ms} ms, ${Math.round(r.body.length / 1024)} KB`);
  if (path === "/gym/app/members") assert.ok(r.body.length < 450 * 1024, "member list stays small");
}
ok("every main screen answers fast with 5000 members and 20000 payments, and the lists stay small");

await owner.goto(BASE + "/gym/app");
const tile = await owner.textContent("main");
assert.match(tile.replace(/\s+/g, " "), new RegExp(`Overdue fees\\s*${truth.overdue}`));
assert.match(tile.replace(/\s+/g, " "), new RegExp(`Due in 3 days\\s*${truth.soon}`));
await owner.goto(BASE + "/gym/app/alerts");
assert.match((await owner.textContent("main")).replace(/\s+/g, " "), new RegExp(`Showing the first 50 of ${truth.overdue}`));
ok("tiles show the true totals, and the long list says it is showing the first 50");

// 40 requests at once through a pool of 10
const burst = await Promise.all(Array.from({ length: 40 }, (_, i) => get(["/gym/app", "/gym/app/members", "/gym/app/payments", "/gym/app/alerts"][i % 4])));
assert.ok(burst.every((r) => r.status === 200), "all 40 parallel requests answered");
console.log(`   40 parallel requests, slowest ${Math.max(...burst.map((r) => r.ms))} ms`);
ok("40 requests at once all succeed (the connection pool queues instead of failing)");

// ---------------------------------------------------------------- many actions at once
const gym2 = await newPage(browser, DESK);
const acct2 = await signup(gym2, { prefix: "CC" });
const state2 = await gym2.context().storageState();
const cc = (await db.query("select id from gyms where name = $1", [acct2.gym])).rows[0].id;
async function pages2(n) {
  return Promise.all(Array.from({ length: n }, async () => {
    const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
    const c = await browser.newContext({ viewport: DESK, storageState: state2, extraHTTPHeaders: { "x-forwarded-for": ip } });
    return c.newPage();
  }));
}

// 12 people add a member at the same moment
const adders = await pages2(12);
await Promise.all(adders.map(async (p, i) => {
  await p.goto(BASE + "/gym/app/members/new", { waitUntil: "networkidle" });
  await p.setInputFiles('input[type=file][accept="image/*"]:not([capture])', photo);
  await p.waitForSelector("text=Saved size");
  await p.fill("#name", `Parallel ${i}`); await p.fill("#phone", `97000000${String(i).padStart(2, "0")}`);
}));
await Promise.all(adders.map((p) => p.click("button:has-text('Add member')")));
await Promise.all(adders.map((p) => p.waitForURL(/members\/[0-9a-f-]{36}$/, { timeout: 60000 })));
const nums = (await db.query("select number from members where gym_id = $1 order by number", [cc])).rows.map((r) => r.number);
assert.equal(nums.length, 12);
assert.deepEqual(nums, Array.from({ length: 12 }, (_, i) => `CC-${1001 + i}`), "numbers are unique and have no gaps");
ok("12 members saved at the same moment: 12 different numbers, no gaps, none lost");

// double click on Save
const dbl = adders[0];
await dbl.goto(BASE + "/gym/app/members/new", { waitUntil: "networkidle" });
await dbl.setInputFiles('input[type=file][accept="image/*"]:not([capture])', photo); await dbl.waitForSelector("text=Saved size");
await dbl.fill("#name", "Double Click"); await dbl.fill("#phone", "9700001234");
await dbl.dblclick("button:has-text('Add member')");
await dbl.waitForURL(/members\/[0-9a-f-]{36}$/);
await dbl.waitForTimeout(800);
assert.equal((await db.query("select count(*) from members where gym_id = $1 and phone = '9700001234'", [cc])).rows[0].count, "1");
ok("double-clicking Add member makes one member");

// payments on one member at the same moment
const target = (await db.query("select id from members where gym_id = $1 and name = 'Parallel 0'", [cc])).rows[0].id;
await db.query("update members set due_date = '2026-01-01', joined_at = '2025-12-01' where id = $1", [target]);
const payers = await pages2(6);
const open = async (p, amount) => {
  await p.goto(`${BASE}/gym/app/members/${target}`, { waitUntil: "networkidle" });
  await p.click("main button:has-text('Record payment')");
  const d = p.locator("dialog[open]");
  await d.locator("input[name=amount]").fill(String(amount));
  await d.locator("label:has-text('Monthly')").first().click();
  await d.locator("label:has-text('Cash')").first().click();
  return d;
};
const dialogs = await Promise.all(payers.map((p, i) => open(p, 1000 + i)));
await Promise.all(dialogs.map((d) => d.locator("button:has-text('Save payment')").click()));
await Promise.all(payers.map((p) => p.waitForSelector("dialog[open]", { state: "detached", timeout: 60000 })));
let m = (await db.query("select due_date::text as due_date from members where id = $1", [target])).rows[0];
assert.equal((await db.query("select count(*) from payments where member_id = $1", [target])).rows[0].count, "6");
assert.equal(m.due_date, "2026-07-01", "6 simultaneous different payments moved the due date by exactly 6 months");
ok("6 different payments at once: all recorded, due date moved exactly 6 months (no lost update)");

const same = await pages2(6);
const dialogs2 = await Promise.all(same.map((p) => open(p, 777)));
await Promise.all(dialogs2.map((d) => d.locator("button:has-text('Save payment')").click()));
await Promise.all(same.map((p) => p.waitForSelector("dialog[open]", { state: "detached", timeout: 60000 }).catch(() => {})));
await new Promise((r) => setTimeout(r, 800));
assert.equal((await db.query("select count(*) from payments where member_id = $1 and amount = 777", [target])).rows[0].count, "1");
m = (await db.query("select due_date::text as due_date from members where id = $1", [target])).rows[0];
assert.equal(m.due_date, "2026-08-01", "only one of the identical payments moved the due date");
ok("6 identical payments at once: recorded once");

// same phone asking for a trial from 8 phones at once
const visitors = await Promise.all(Array.from({ length: 8 }, async () => (await newPage(browser, PHONE))));
await Promise.all(visitors.map(async (v) => { await v.goto(`${BASE}/gym/t/${(await db.query("select slug from gyms where id=$1", [cc])).rows[0].slug}`, { waitUntil: "networkidle" }); await v.fill("#name", "Same Person"); await v.fill("#phone", "9555512345"); await v.click("label:has-text('Morning')"); }));
await Promise.all(visitors.map((v) => v.click("button:has-text('Book my free trial')")));
await new Promise((r) => setTimeout(r, 2500));
assert.equal((await db.query("select count(*) from trials where gym_id = $1", [cc])).rows[0].count, "1");
ok("the same phone requesting a trial 8 times at once makes one request");

// ---------------------------------------------------------------- database goes away
function proxy(port, target) {
  const sockets = new Set(); let mode = "up";
  const srv = net.createServer((c) => {
    sockets.add(c); c.on("close", () => sockets.delete(c)); c.on("error", () => {});
    if (mode === "refuse") return c.destroy();
    if (mode === "hang") return; // accept, then say nothing
    const u = net.connect(target, "127.0.0.1"); sockets.add(u); u.on("close", () => sockets.delete(u)); u.on("error", () => c.destroy()); c.on("error", () => u.destroy());
    c.pipe(u); u.pipe(c);
  }).listen(port);
  return { set(m) { mode = m; if (m !== "up") for (const s of sockets) s.destroy(); }, close: () => { for (const s of sockets) s.destroy(); srv.close(); } };
}
const px = proxy(54330, 54329);
const child = spawn(process.execPath, ["--env-file=tests/e2e/test.env", "node_modules/next/dist/bin/next", "start", "-p", "3301"], { env: { ...process.env, DATABASE_URL: "postgres://postgres:postgres@localhost:54330/gym" }, stdio: "ignore" });
const B2 = "http://localhost:3301";
for (let i = 0; i < 40; i++) { try { if ((await fetch(B2 + "/gym/login")).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
try {
  assert.equal((await get("/gym/app", B2)).status, 200);
  ok("second app instance reaches the database through the switchable proxy");

  px.set("refuse"); // every connection is cut at once
  await new Promise((r) => setTimeout(r, 200));
  const t0 = Date.now();
  const down = await get("/gym/app/members", B2);
  console.log(`   database down: status ${down.status} after ${down.ms} ms`);
  assert.ok(down.status >= 500 || down.status === 200, "answers rather than hangs");
  assert.ok(down.ms < 15000, "answers within 15 s");
  assert.ok(/We could not load this|Application error|Internal Server Error/.test(down.body) || down.status >= 500);
  assert.ok(Date.now() - t0 < 15000);
  assert.equal((await fetch(B2 + "/gym/login")).status, 200, "the app itself is still alive and serves the login page");
  ok("database dropped: pages fail fast with an error screen, the server stays alive");

  px.set("hang"); // accepts connections, never answers
  const h = await get("/gym/app/payments", B2);
  console.log(`   database hanging: status ${h.status} after ${h.ms} ms`);
  assert.ok(h.ms < 15000, "a database that never answers is given up on in under 15 s");
  ok("database that accepts but never answers: gives up within the timeout instead of hanging");

  px.set("up");
  let back = null;
  for (let i = 0; i < 10 && !(back?.status === 200); i++) { back = await get("/gym/app/members", B2); if (back.status !== 200) await new Promise((r) => setTimeout(r, 500)); }
  assert.equal(back.status, 200, "recovers by itself, no restart");
  const r2 = await Promise.all(Array.from({ length: 20 }, () => get("/gym/app", B2)));
  assert.ok(r2.every((r) => r.status === 200));
  ok("database back: the app recovers by itself, no restart, 20 parallel requests fine");

  // dropped idle connections must not crash the process
  px.set("refuse"); px.set("up");
  await new Promise((r) => setTimeout(r, 500));
  assert.equal((await fetch(B2 + "/gym/login")).status, 200);
  assert.equal((await get("/gym/app", B2)).status, 200);
  ok("idle connections cut by the database server do not crash the app");
} finally { child.kill(); px.close(); }

for (const p of [owner, gym2]) assert.deepEqual(p.errors.filter((e) => !/caret-color|Failed to load resource/.test(e)), [], "console errors");
ok("no console errors");
await browser.close(); await db.end();
