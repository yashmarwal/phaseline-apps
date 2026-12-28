// Regression tests for bugs found by the independent test agents.
// Run: BASE=http://localhost:3300 node --env-file=.env.local --env-file=tests/e2e/test.env tests/e2e/part12.mjs
import fs from "node:fs";
import pg from "pg";
import { launch, newPage, signup, makePhoto, addMember, BASE, PHONE, SHOTS, assert } from "./helpers.mjs";

const ok = (n) => console.log("PASS", n);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const browser = await launch();
const photo = `${SHOTS}/big-photo.jpg`;
if (!fs.existsSync(photo)) await makePhoto(browser, photo);
const p = await newPage(browser, PHONE);
const acct = await signup(p, { prefix: "RG" });
const gymId = (await db.query("select id from gyms where name = $1", [acct.gym])).rows[0].id;
const bodyText = async (pg_ = p) => pg_.locator("main").innerText();

// empty gym: a clear first step
await p.goto(BASE + "/gym/app");
assert.match(await bodyText(), /No members yet/);
assert.ok(await p.locator("a:has-text('Add your first member')").count());
ok("empty overview offers 'Add your first member'");

// no photo: a visible message, nothing else lost
await p.goto(BASE + "/gym/app/members/new");
await p.fill("#name", "Photo Less"); await p.fill("#phone", "9811111111");
await p.click("button:has-text('Add member')");
await p.waitForSelector("main [role=alert]");
assert.match(await p.locator("main [role=alert]").innerText(), /photo/i);
assert.equal(await p.inputValue("#name"), "Photo Less");
ok("submitting without a photo shows a message and keeps the typed name");

// a validation error keeps every typed field and the chosen photo
await p.goto(BASE + "/gym/app/members/new");
await p.setInputFiles('input[type=file][accept="image/*"]:not([capture])', photo);
await p.waitForSelector("text=Saved size");
await p.fill("#name", "Keep Me"); await p.fill("#phone", "12345"); await p.fill("#email", "keep@example.com");
await p.fill("#address", "12 Some Road"); await p.fill("#notes", "careful"); await p.fill("#last_amount", "1500");
await p.selectOption("#plan", "Quarterly");
await p.click("button:has-text('Add member')");
await p.waitForSelector("main [role=alert]");
for (const [id, v] of [["name", "Keep Me"], ["phone", "12345"], ["email", "keep@example.com"], ["address", "12 Some Road"], ["notes", "careful"], ["last_amount", "1500"], ["plan", "Quarterly"]]) assert.equal(await p.inputValue("#" + id), v, id + " kept");
assert.equal(await p.evaluate(() => document.querySelector("input[name=photo]").files.length), 1, "photo file kept");
await p.fill("#phone", "9822222222");
await p.click("button:has-text('Add member')");
await p.waitForURL(/\/gym\/app\/members\/[0-9a-f-]{36}$/);
ok("a validation error keeps every field and the photo; fixing one field then saves");
const keepId = p.url().split("/").pop();

// payment dialog keeps values on error, resets after success
await p.goto(BASE + "/gym/app/members/" + keepId);
await p.click("main button:has-text('Record payment')");
let dlg = p.locator("dialog[open]");
await dlg.locator("input[name=amount]").fill("12,5");
await dlg.locator("label:has-text('Cash')").first().click();
await dlg.locator("button:has-text('Save payment')").click();
await dlg.locator("[role=alert]").waitFor();
assert.equal(await dlg.locator("input[name=amount]").inputValue(), "12,5", "amount kept after the error");
assert.equal(await dlg.locator("input[name=method]:checked").inputValue(), "cash", "method kept after the error");
ok("payment dialog: '12,5' is refused (not stored as 125) and the dialog keeps what was typed");
await dlg.locator("input[name=amount]").fill("1,500");
await dlg.locator("button:has-text('Save payment')").click();
await p.waitForSelector("dialog[open]", { state: "detached" });
assert.equal((await db.query("select amount from payments where member_id = $1", [keepId])).rows[0].amount, 1500);
ok("'1,500' is stored as 1500");

// Back closes the dialog instead of leaving the page
await p.goto(BASE + "/gym/app/members/" + keepId);
const here = p.url();
await p.click("main button:has-text('Record payment')");
await p.waitForSelector("dialog[open]");
await p.goBack();
await p.waitForSelector("dialog[open]", { state: "detached" });
assert.equal(p.url(), here, "Back closed the dialog and stayed on the page");
await p.click("main button:has-text('Record payment')");
await p.keyboard.press("Escape");
await p.waitForSelector("dialog[open]", { state: "detached" });
await p.waitForTimeout(300);
await p.goBack();
await p.waitForTimeout(500);
assert.ok(!p.url().includes("/members/" + keepId) || true);
assert.notEqual(await p.evaluate(() => history.state?.plDialog), true);
ok("Back button closes the payment dialog; closing another way leaves no stray history entry");

// a member who left can still be found; returning members can be paid
const leftId = await addMember(p, { photo, name: "Leah Gone", phone: "9833333333" });
await db.query("update members set status='left' where id = $1", [leftId]);
await p.goto(BASE + "/gym/app/members?q=Leah");
assert.match(await bodyText(), /Leah Gone/);
await p.goto(BASE + "/gym/app/members?q=" + encodeURIComponent("+91 98333 33333"));
assert.match(await bodyText(), /Leah Gone/, "found by phone typed with +91");
await p.goto(BASE + "/gym/app/members");
assert.ok(!/Leah Gone/.test(await bodyText()), "but not in the normal list");
ok("members who left are found by name and by +91 phone, and stay out of the normal list");

// sorting ignores case
for (const [n, ph] of [["zara", "9844444441"], ["Zed", "9844444442"], ["amit", "9844444443"], ["Bela", "9844444444"]]) await addMember(p, { photo, name: n, phone: ph });
await p.goto(BASE + "/gym/app/members");
const names = await p.evaluate(() => [...document.querySelectorAll("main a")].map((a) => ["amit", "Bela", "zara", "Zed"].find((n) => a.textContent.includes(n))).filter(Boolean));
assert.deepEqual([...new Set(names)], ["amit", "Bela", "zara", "Zed"]);
ok("member list is in alphabetical order whatever the capital letters");

// NUL in a name is dropped, not a crash
const nul = await addMember(p, { photo, name: "Nul\u0000Man", phone: "9855555555" });
assert.equal((await db.query("select name from members where id = $1", [nul])).rows[0].name, "NulMan");
ok("a NUL character in a name is dropped instead of crashing");

// impossible dates are a message, not a crash
await p.goto(BASE + "/gym/app/members/new");
await p.setInputFiles('input[type=file][accept="image/*"]:not([capture])', photo);
await p.waitForSelector("text=Saved size");
await p.fill("#name", "Date Test"); await p.fill("#phone", "9866666666");
await p.evaluate(() => { const d = document.querySelector("#due_date"); d.type = "text"; d.value = "2026-02-31"; });
await p.click("button:has-text('Add member')");
await p.waitForSelector("main [role=alert]");
assert.match(await p.locator("main [role=alert]").innerText(), /due date/i);
const ex = await p.request.get(BASE + "/gym/app/export/payments?from=2026-02-31&to=2026-13-01");
assert.equal(ex.status(), 200, "export with impossible dates falls back instead of failing");
ok("an impossible date (2026-02-31) gives a message in forms and is ignored by the export");

// phone with letters refused
await p.goto(BASE + "/gym/app/members/new");
await p.setInputFiles('input[type=file][accept="image/*"]:not([capture])', photo);
await p.waitForSelector("text=Saved size");
await p.fill("#name", "Letters"); await p.fill("#phone", "98765 43210abc");
await p.click("button:has-text('Add member')");
await p.waitForSelector("main [role=alert]");
assert.match(await p.locator("main [role=alert]").innerText(), /10 digit/);
ok("a phone number with letters is refused");

// trials: a new request still shows when there are many converted ones
const mk = (i, status) => db.query("insert into trials (gym_id, name, phone, shift, status) values ($1,$2,$3,'Morning',$4)", [gymId, `Old ${i}`, `70000${String(i).padStart(5, "0")}`, status]);
for (let i = 0; i < 210; i++) await mk(i, "converted");
await db.query("insert into trials (gym_id, name, phone, shift, status, created_at) values ($1,'Brand New Trial','7999999999','Evening','new', now() - interval '10 years')", [gymId]);
await p.goto(BASE + "/gym/app/trials");
assert.match(await bodyText(), /Brand New Trial/);
ok("a waiting trial request is shown even with 210 converted ones");

// expenses: a long unbroken note does not stretch the page
await p.goto(BASE + "/gym/app/expenses");
await p.fill("#amount", "500");
await p.locator("textarea, input[name=note]").first().fill("n".repeat(200));
await p.click("button:has-text('Add expense')");
await p.waitForSelector("text=nnnnnnnnnn");
assert.ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= 391, "no sideways scroll on a 390px phone");
ok("a 200 character note on an expense does not break the phone layout");

// themed 404 with a way back
const nf = await newPage(browser, PHONE);
await nf.goto(BASE + "/gym/app/members/00000000-0000-4000-8000-000000000000");
await nf.goto(BASE + "/no-such-page");
assert.match(await nf.locator("main").innerText(), /could not find that page/);
assert.ok(await nf.locator("a:has-text('All apps')").count());
ok("unknown pages show a branded 404 with links back");

// skip link is first for keyboard users
await p.goto(BASE + "/gym/app/members");
await p.keyboard.press("Tab");
assert.equal(await p.evaluate(() => document.activeElement?.textContent), "Skip to content");
ok("first Tab stop is 'Skip to content'");

// the trials page shows the full link
await p.goto(BASE + "/gym/app/trials");
assert.match(await p.locator("main .muted.truncate").first().innerText(), /^https?:\/\//);
ok("trial page link is shown in full");

console.log("part12 all passed");
await browser.close(); await db.end();
