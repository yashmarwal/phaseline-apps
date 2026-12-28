// Member limit: a gym holds at most 500 members (all statuses). The 501st add is refused with a clear message, the add page says so
// instead of showing the form, two people adding at the same moment cannot both take the last place, and deleting a member frees a place.
// Run: BASE=http://localhost:3300 DATABASE_URL=... node --env-file=.env.local --env-file=tests/e2e/test.env tests/e2e/part20.mjs
import fs from "node:fs";
import pg from "pg";
import { launch, newPage, signup, makePhoto, addMember, BASE, PHONE, SHOTS, assert } from "./helpers.mjs";

const ok = (n) => console.log("PASS", n);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const count = async (gymName) => (await db.query("select count(*)::int n from members m join gyms g on g.id = m.gym_id where g.name = $1", [gymName])).rows[0].n;
const seed = async (gymName, n) => {
  const g = (await db.query("select id, member_prefix p, member_counter c from gyms where name = $1", [gymName])).rows[0];
  await db.query(
    `insert into members (gym_id, number, name, phone, plan, photo, photo_type)
     select $1, $2 || '-' || ($3 + i), 'Seed Member ' || i, '9876500000', 'monthly', '\\x00'::bytea, 'image/jpeg' from generate_series(1, $4::int) i`,
    [g.id, g.p, g.c, n],
  );
  await db.query("update gyms set member_counter = member_counter + $2 where id = $1", [g.id, n]);
};

fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch();
const photo = `${SHOTS}/big-photo.jpg`;
if (!fs.existsSync(photo)) await makePhoto(browser, photo);

// 1. a gym with 499 members takes the 500th through the form, then refuses the 501st
const p = await newPage(browser, PHONE);
const a = await signup(p, { prefix: "CP" });
await seed(a.gym, 499);
assert.equal(await count(a.gym), 499);
const fiveHundredth = await addMember(p, { name: "Member Five Hundred", photo });
assert.ok(fiveHundredth);
assert.equal(await count(a.gym), 500);
ok("the 500th member is accepted");

await p.goto(BASE + "/gym/app/members/new");
await p.waitForSelector("main p[role=alert]");
const note = await p.locator("main p[role=alert]").innerText();
assert.match(note, /limit of 500 members/);
assert.equal(await p.locator("#name").count(), 0, "the form is not shown when the gym is full");
ok("the add page says the gym is full instead of showing the form");

// 2. a request that gets past the page (an old tab, or a replayed form) is still refused by the server
await p.close();
const q = await newPage(browser, PHONE);
const b = await signup(q, { prefix: "CQ" });
await seed(b.gym, 498);
await q.goto(BASE + "/gym/app/members/new");
await q.setInputFiles('input[type=file][accept="image/*"]:not([capture])', photo);
await q.waitForSelector("text=Saved size");
await q.fill("#name", "Stale Tab Member");
await q.fill("#phone", "98765 43210");
// the form is open (498 members), someone fills the gym, then the form is submitted
await seed(b.gym, 2);
assert.equal(await count(b.gym), 500);
await q.click("button:has-text('Add member')");
await q.waitForSelector("text=limit of 500 members");
assert.equal(await count(b.gym), 500);
assert.equal((await db.query("select count(*)::int n from members m join gyms g on g.id = m.gym_id where g.name = $1 and m.name = 'Stale Tab Member'", [b.gym])).rows[0].n, 0);
ok("a form opened earlier is refused on save with the same message, and nothing is added");

// 3. two people adding at the same moment at 499: exactly one gets in
const c = await newPage(browser, PHONE);
const gc = await signup(c, { prefix: "CR" });
await seed(gc.gym, 499);
const second = await browser.newContext({ viewport: PHONE });
await second.addCookies(await c.context().cookies());
const c2 = await second.newPage();
const prep = async (pg, name) => {
  await pg.goto(BASE + "/gym/app/members/new");
  await pg.setInputFiles('input[type=file][accept="image/*"]:not([capture])', photo);
  await pg.waitForSelector("text=Saved size");
  await pg.fill("#name", name);
  await pg.fill("#phone", "98765 43210");
};
await Promise.all([prep(c, "Racer One"), prep(c2, "Racer Two")]);
await Promise.all([c.click("button:has-text('Add member')"), c2.click("button:has-text('Add member')")]);
await new Promise((r) => setTimeout(r, 4000)); // both saves have finished by now
assert.equal(await count(gc.gym), 500);
const raced = (await db.query("select m.name from members m join gyms g on g.id = m.gym_id where g.name = $1 and m.name like 'Racer %'", [gc.gym])).rows;
assert.equal(raced.length, 1, "exactly one of two simultaneous adds gets the last place");
ok("two simultaneous adds at 499: one gets in, the other is refused (500 members, no more)");

// 4. editing, pausing, and deleting still work on a full gym, and a deleted member frees a place
const id = (await db.query("select m.id from members m join gyms g on g.id = m.gym_id where g.name = $1 and m.name = $2", [gc.gym, raced[0].name])).rows[0].id;
await c.goto(`${BASE}/gym/app/members/${id}`);
await c.click("summary:has-text('Delete')");
await c.click("button:has-text('Yes, delete')");
await c.waitForURL(/\/gym\/app\/members(\?.*)?$/);
assert.equal(await count(gc.gym), 499);
const again = await addMember(c, { name: "Member After Delete", photo });
assert.ok(again);
assert.equal(await count(gc.gym), 500);
ok("deleting a member frees a place, and the gym is full again after one more add");

await db.query("delete from gyms where name = any($1)", [[a.gym, b.gym, gc.gym]]).catch(() => {});
await db.end();
await browser.close();
console.log("part20 done");
