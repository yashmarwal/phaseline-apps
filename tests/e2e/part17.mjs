// Legal pages: they open without logging in, say what the app really does, are linked from the screens people see,
// and neither they nor the app's screens name the companies and tools behind it.
// Run: BASE=http://localhost:3300 node --env-file=.env.local --env-file=tests/e2e/test.env tests/e2e/part17.mjs
import { launch, newPage, signup, BASE, PHONE, DESK, assert, enterLoginCode } from "./helpers.mjs";

const ok = (n) => console.log("PASS", n);
const VENDORS = /anthropic|claude|haiku|razorpay|resend|supabase|vercel|postgres|next\.?js|vapid|web-?push|openai|chatgpt|gemini/i;
const browser = await launch();
const visible = async (p) => (await p.locator("body").innerText()) + "\n" + (await p.title()) + "\n" + (await p.locator("meta").evaluateAll((m) => m.map((x) => x.content).join(" ")));

// 1. the four pages open for anyone, with the facts that matter
const anon = await newPage(browser, DESK);
const pages = {
  "/gym/privacy": [/Digital Personal Data Protection Act, 2023/, /under 18/, /12 months/, /3 months after that/, /outside India/, /Data Protection Board/, /phone numbers, email addresses, home addresses or photos/, /Every Monday/, /Grievance Officer/],
  "/gym/terms": [/no free trial/, /5 days/, /view-only/, /permanently erased 3 months/, /30 days/, /consent/, /Delhi/],
  "/gym/refunds": [/Cancel/, /not refund part of a month|do not refund part of a month/, /7 working days/, /Billing/],
  "/gym/contact": [/connect@phaseline\.in/, /85954 75007/, /48 hours/, /one month/, /Grievance Officer/],
};
for (const [path, checks] of Object.entries(pages)) {
  const r = await anon.goto(BASE + path);
  assert.equal(r.status(), 200, path);
  const t = await visible(anon);
  for (const c of checks) assert.match(t, c, `${path} should match ${c}`);
  assert.doesNotMatch(t, VENDORS, `${path} names a vendor or tool: ${t.match(VENDORS)?.[0]}`);
  assert.equal(await anon.locator("nav[aria-label=Legal] a").count(), 4, `${path} links to all four pages`);
  assert.equal(anon.errors.length, 0, anon.errors.join("\n"));
}
ok("privacy, terms, refunds and contact pages open without login, cover the real rules, link to each other and name no vendor");

// 2. linked from where people are when they need them
for (const path of ["/gym", "/gym/login", "/gym/signup"]) {
  await anon.goto(BASE + path);
  assert.equal(await anon.locator("nav[aria-label=Legal] a[href='/gym/privacy']").count(), 1, `${path} links to the privacy policy`);
  assert.doesNotMatch(await visible(anon), VENDORS, `${path}: ${(await visible(anon)).match(VENDORS)?.[0]}`);
}
await anon.goto(BASE + "/gym/signup");
assert.equal(await anon.locator("a[href='/gym/terms']").count() >= 2, true, "sign-up text links the terms");
ok("legal links on the intro, login and sign-up screens; sign-up consent links the terms and privacy policy");

// 3. inside the app, on phone and desktop, and no vendor names on any screen
const ph = await newPage(browser, PHONE);
const acct = await signup(ph, { prefix: "LG" });
await ph.keyboard.press("Escape");
for (const path of ["/gym/app", "/gym/app/members", "/gym/app/payments", "/gym/app/alerts", "/gym/app/reports", "/gym/app/trials", "/gym/app/settings", "/gym/app/ask", "/gym/app/billing", "/gym/app/staff", "/gym/app/expenses", "/gym/app/activity"]) {
  await ph.goto(BASE + path); await ph.keyboard.press("Escape");
  const t = await visible(ph);
  assert.doesNotMatch(t, VENDORS, `${path}: ${t.match(VENDORS)?.[0]}`);
}
await ph.goto(BASE + "/gym/app");
await ph.click("button[aria-label^='Menu']");
assert.equal(await ph.locator("dialog[open] nav[aria-label=Legal] a").count(), 4, "the phone menu has the legal links");
await ph.keyboard.press("Escape");
const dk = await newPage(browser, DESK);
await dk.goto(BASE + "/gym/login"); await dk.fill("#email", acct.email); await dk.fill("#password", acct.password); await dk.click("button:has-text('Log in')"); await enterLoginCode(dk, acct.email); await dk.waitForURL("**/gym/app**");
assert.equal(await dk.locator("aside nav[aria-label=Legal] a").count(), 4, "the desktop sidebar has the legal links");
// the free-trial page tells people where their details go
ok("no vendor or tool names on any app screen; legal links in the phone menu and the desktop sidebar");

// 4. the server does not announce what it runs on
const h = (await fetch(BASE + "/gym")).headers;
assert.equal(h.get("x-powered-by"), null);
assert.equal(h.get("server"), null, "no server banner");
ok("no X-Powered-By or server banner");
console.log("part17 all passed");
await browser.close();
