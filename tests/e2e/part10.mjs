// Owner and staff password reset. Run: BASE=http://localhost:3300 node --env-file=.env.local --env-file=tests/e2e/test.env tests/e2e/part10.mjs
import http from "node:http";
import pg from "pg";
import { launch, newPage, signup, BASE, PHONE, assert, uid, enterLoginCode } from "./helpers.mjs";

const ok = (n) => console.log("PASS", n);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const browser = await launch();

// The reset text is no longer kept in the database, so the mock mail provider catches the emails instead.
const mails = [];
const mockMail = http.createServer((req, res) => {
  let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { mails.push(JSON.parse(b)); res.statusCode = 200; res.end("{}"); });
}).listen(3999);
const bodiesFor = (email) => mails.filter((m) => m.to === email && m.subject === "Set a new password").map((m) => m.text);
const linkFor = async (email, n = 1) => bodiesFor(email).slice(-n).reverse().map((t) => t.match(/https?:\/\/\S+\/gym\/reset\/(\S+)/)?.[1]);
async function ask(email) {
  const p = await newPage(browser, PHONE);
  await p.goto(BASE + "/gym/forgot");
  await p.fill("#email", email);
  await p.click("button:has-text('Email me a link')");
  await p.waitForSelector("main [role=status], main [role=alert]");
  const text = await p.locator("main [role=status], main [role=alert]").first().innerText();
  await new Promise((r) => setTimeout(r, 800)); // the email is made just after the reply, so the reply time gives nothing away
  await p.close();
  return text;
}
const logIn = async (email, password) => {
  const p = await newPage(browser, PHONE);
  await p.goto(BASE + "/gym/login");
  await p.fill("#email", email); await p.fill("#password", password);
  await p.click("button:has-text('Log in')");
  await p.waitForTimeout(900);
  if (p.url().includes("/gym/login/verify")) { await enterLoginCode(p, email); await p.waitForTimeout(900); }
  const url = p.url();
  await p.close();
  return url.includes("/gym/app");
};

// 1. the login page links to it
const lp = await newPage(browser, PHONE);
await lp.goto(BASE + "/gym/login");
await lp.click("text=Forgot your password?");
await lp.waitForURL("**/gym/forgot");
await lp.close();
ok("login page links to the forgot password page");

// 2. unknown email gets the same answer and nothing is stored
const before = (await db.query("select count(*)::int n from password_resets")).rows[0].n;
const unknown = `nobody-${uid()}@example.com`;
const msg1 = await ask(unknown);
assert.match(msg1, /has an account/);
assert.equal((await db.query("select count(*)::int n from password_resets")).rows[0].n, before);
assert.equal((await linkFor(unknown))[0], undefined);
ok("unknown email: same message, no link, nothing stored");

// 3. a real owner gets a link; only a hash is stored
const owner = await newPage(browser, PHONE);
const acct = await signup(owner, { prefix: "PR" });
const msg2 = await ask(acct.email);
assert.equal(msg2.replace(acct.email, "X"), msg1.replace(unknown, "X"), "same wording for known and unknown");
const [tok] = await linkFor(acct.email);
assert.ok(tok && tok.length >= 40, "link made");
const link = bodiesFor(acct.email).at(-1);
assert.equal((await db.query("select count(*) from email_log where to_email = $1 and body like '%/gym/reset/%'", [acct.email])).rows[0].count, "0", "the reset link is not kept in the email log");
assert.ok(link.includes(`${process.env.APP_URL}/gym/reset/`), "link starts with APP_URL, not a request header");
const stored = await db.query("select token_hash from password_resets pr join users u on u.id = pr.user_id where u.email = $1", [acct.email]);
assert.equal(stored.rowCount, 1);
assert.ok(!stored.rows[0].token_hash.includes(tok), "the token itself is not stored");
ok("owner gets one link, built from APP_URL, and only its hash is stored");

// 4. form checks, then success
const rp = await newPage(browser, PHONE);
await rp.goto(`${BASE}/gym/reset/${tok}`);
await rp.fill("#password", "brand-new-pass-9"); await rp.fill("#again", "different-pass-9");
await rp.click("button:has-text('Save new password')");
await rp.waitForSelector("main [role=alert]");
assert.match(await rp.locator("main [role=alert]").innerText(), /not the same/);
await rp.fill("#password", "short"); await rp.fill("#again", "short");
await rp.evaluate(() => document.querySelector("form").noValidate = true);
await rp.click("button:has-text('Save new password')");
await rp.waitForFunction(() => /at least 8/.test(document.querySelector("main [role=alert]")?.textContent ?? ""));
await rp.fill("#password", "brand-new-pass-9"); await rp.fill("#again", "brand-new-pass-9");
await rp.click("button:has-text('Save new password')");
await rp.waitForURL("**/gym/login?reset=1");
assert.match(await rp.locator("main").innerText(), /password is changed/);
await rp.close();
ok("mismatch and short passwords are refused; a good one lands on login with a notice");

// 5. old password dead, new one works, and the session that was already open ended
assert.equal(await logIn(acct.email, acct.password), false);
assert.equal(await logIn(acct.email, "brand-new-pass-9"), true);
await owner.goto(BASE + "/gym/app/members");
assert.ok(owner.url().includes("/gym/login"), "the session that was open before the reset is ended");
await owner.close();
ok("old password refused, new one works, open session ended");

// 6. the link works once
const reuse = await newPage(browser, PHONE);
await reuse.goto(`${BASE}/gym/reset/${tok}`);
assert.match(await reuse.locator("main").innerText(), /already been used or has expired/);
await reuse.close();
ok("a used link shows the expired page");

// 7. expired link
const o2 = await newPage(browser, PHONE);
const a2 = await signup(o2, { prefix: "PX" });
await ask(a2.email);
const [t2] = await linkFor(a2.email);
await db.query("update password_resets set expires_at = now() - interval '1 minute' where token_hash = encode(sha256($1::bytea), 'hex')", [t2]);
const ex = await newPage(browser, PHONE);
await ex.goto(`${BASE}/gym/reset/${t2}`);
assert.match(await ex.locator("main").innerText(), /expired/);
await ex.close();
ok("an expired link is refused");

// 8. a newer link replaces the older one
const o3 = await newPage(browser, PHONE);
const a3 = await signup(o3, { prefix: "PY" });
await ask(a3.email);
const [first] = await linkFor(a3.email);
await db.query("delete from rate_limits where key = $1", [`forgot:${a3.email}`]);
await ask(a3.email);
const [second] = await linkFor(a3.email);
assert.notEqual(first, second);
const f1 = await newPage(browser, PHONE); await f1.goto(`${BASE}/gym/reset/${first}`);
assert.match(await f1.locator("main").innerText(), /already been used or has expired/);
const f2 = await newPage(browser, PHONE); await f2.goto(`${BASE}/gym/reset/${second}`);
assert.ok(await f2.locator("#password").count(), "newest link shows the form");
ok("asking again cancels the older link");

// 9. two people clicking the same link at the same time: only one wins
const g1 = await newPage(browser, PHONE), g2 = await newPage(browser, PHONE);
for (const [g, pw] of [[g1, "race-winner-one-1"], [g2, "race-winner-two-2"]]) {
  await g.goto(`${BASE}/gym/reset/${second}`);
  await g.fill("#password", pw); await g.fill("#again", pw);
}
await Promise.all([g1, g2].map((g) => g.evaluate(() => document.querySelector("form").requestSubmit())));
await Promise.all([g1, g2].map((g) => g.waitForFunction(() => location.pathname.endsWith("/login") || document.querySelector("main [role=alert]"), null, { timeout: 15000 })));
const wins = [g1, g2].filter((g) => g.url().includes("/gym/login")).length;
assert.equal(wins, 1, "exactly one of two simultaneous resets succeeds");
const won1 = await logIn(a3.email, "race-winner-one-1"), won2 = await logIn(a3.email, "race-winner-two-2");
assert.equal(Number(won1) + Number(won2), 1, "exactly one new password works");
ok("same link used twice at once: one wins, the other is refused");

// 10. asking too often is limited
const a4 = `limit-${uid()}@example.com`;
for (let i = 0; i < 3; i++) await ask(a4);
assert.match(await ask(a4), /Too many requests/);
ok("4th request for one email in an hour is limited");

// 11. front desk staff can reset too
const o5 = await newPage(browser, PHONE);
await signup(o5, { prefix: "PZ" });
const staffEmail = `desk-${uid()}@example.com`;
await o5.goto(BASE + "/gym/app/staff");
await o5.fill("input[name=name]", "Desk Person");
await o5.fill("input[name=email]", staffEmail);
await o5.fill("input[name=password]", "desk-pass-1234");
await o5.click("button:has-text('Add')");
await o5.waitForSelector("text=can now log in");
await ask(staffEmail);
const [st] = await linkFor(staffEmail);
const sp = await newPage(browser, PHONE);
await sp.goto(`${BASE}/gym/reset/${st}`);
await sp.fill("#password", "desk-new-pass-77"); await sp.fill("#again", "desk-new-pass-77");
await sp.click("button:has-text('Save new password')");
await sp.waitForURL("**/gym/login?reset=1");
assert.equal(await logIn(staffEmail, "desk-new-pass-77"), true);
ok("front desk staff can reset their own password");

console.log("part10 all passed");
await browser.close(); await db.end(); mockMail.close();
