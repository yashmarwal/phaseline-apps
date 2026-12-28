// Email code (OTP) at sign-up: nothing is created until the right code is entered.
import { launch, newPage, BASE, PHONE, uid, emailedCode, assert } from "./helpers.mjs";
import pg from "pg";
const ok = (m) => console.log("PASS " + m);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:54329/gym" });
await db.connect();
const browser = await launch();
const p = await newPage(browser, PHONE);
const email = `otp-${uid()}@example.com`;

async function start(page, em) {
  await page.goto(BASE + "/gym/signup");
  await page.fill("#gymName", "Code Gym " + uid());
  await page.fill("#prefix", "CG");
  await page.fill("#name", "Test Owner");
  await page.fill("#email", em);
  await page.fill("#password", "correct-horse-1");
  await page.check("input[name=consent]");
  await page.click("button:has-text('Create your gym')");
  await page.waitForURL("**/gym/signup/verify");
}

// 1. the form leads to the code page and creates nothing yet
await start(p, email);
assert.equal((await db.query("select 1 from users where email = $1", [email])).rowCount, 0, "no login before the code");
assert.equal((await db.query("select 1 from signup_otps where email = $1", [email])).rowCount, 1);
assert.match(await p.locator("main").innerText(), new RegExp(email.replace(".", "\\.")));
ok("sign-up asks for the emailed code and creates no gym yet");

// 2. wrong code is refused, and five wrong codes end it
const real = await emailedCode(email);
const wrong = real === "000000" ? "111111" : "000000";
await p.fill("#code", "12ab");
await p.click("button:has-text('Verify and create my gym')");
assert.equal(await p.locator("#code").evaluate((i) => i.validity.valid), false, "letters are rejected by the field");
await p.fill("#code", wrong);
await p.click("button:has-text('Verify and create my gym')");
await p.locator("main [role=alert]").first().waitFor();
assert.match(await p.locator("main [role=alert]").first().innerText(), /not right/);
assert.equal((await db.query("select 1 from users where email = $1", [email])).rowCount, 0);
ok("a wrong code is refused");

// 3. a new code cannot be asked for within a minute, and the old one still works
await p.click("button:has-text('Send a new code')");
await p.getByText(/Wait \d+ seconds/).waitFor();
ok("a new code needs a 60 second wait");

// 4. the right code creates the gym and logs in; the code cannot be used twice
await p.fill("#code", real);
await p.click("button:has-text('Verify and create my gym')");
await p.waitForURL("**/gym/app/settings?welcome=1");
assert.equal((await db.query("select 1 from users where email = $1", [email])).rowCount, 1);
assert.equal((await db.query("select 1 from signup_otps where email = $1", [email])).rowCount, 0, "the pending row is gone");
ok("the right code creates the gym and signs in");

// 5. an expired code and the five-tries limit
const e2 = `otp-${uid()}@example.com`;
const q = await newPage(browser, PHONE);
await start(q, e2);
const code2 = await emailedCode(e2);
await db.query("update signup_otps set expires_at = now() - interval '1 minute' where email = $1", [e2]);
await q.fill("#code", code2);
await q.click("button:has-text('Verify and create my gym')");
await q.locator("main [role=alert]").first().waitFor();
assert.match(await q.locator("main [role=alert]").first().innerText(), /expired/);
assert.equal((await db.query("select 1 from users where email = $1", [e2])).rowCount, 0);
ok("an expired code is refused");

const e3 = `otp-${uid()}@example.com`;
const r = await newPage(browser, PHONE);
await start(r, e3);
const code3 = await emailedCode(e3);
const bad = code3 === "000000" ? "111111" : "000000";
for (let i = 0; i < 5; i++) {
  await r.fill("#code", bad);
  await r.click("button:has-text('Verify and create my gym')");
  await r.locator("main [role=alert]").first().waitFor();
  await r.waitForTimeout(150);
}
await r.fill("#code", code3);
await r.click("button:has-text('Verify and create my gym')");
await r.locator("main [role=alert]").first().waitFor();
assert.equal((await db.query("select 1 from users where email = $1", [e3])).rowCount, 0, "five wrong tries lock that code, even the right one");
ok("five wrong codes lock the code");

// 6. no code page without a pending sign-up
const s = await newPage(browser, PHONE);
await s.goto(BASE + "/gym/signup/verify");
assert.match(s.url(), /\/gym\/signup$/);
ok("the code page needs a started sign-up");

assert.equal(p.errors.length, 0, p.errors.join("\n"));
await db.end();
await browser.close();
console.log("part19 all passed");
