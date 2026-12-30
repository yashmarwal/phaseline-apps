import fs from "node:fs";
import { launch, newPage, signup, BASE, PHONE, DESK, SHOTS, assert, enterLoginCode } from "./helpers.mjs";

fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch();
const results = [];
const ok = (name) => { results.push(name); console.log("PASS", name); };

// phone: signup, tabs visible, sidebar hidden
const p = await newPage(browser, PHONE);
const acct = await signup(p);
ok("signup creates gym and lands on setup");
await p.screenshot({ path: `${SHOTS}/p0-phone-settings.png`, fullPage: true });
assert.ok(await p.locator("nav[aria-label=Main]").last().isVisible(), "tab bar visible on phone");
assert.equal(await p.locator("aside").isVisible(), false, "sidebar hidden on phone");
ok("phone shows bottom tabs, no sidebar");

// theme change persists and applies
await p.click("button[role=radio]:has-text('Ocean')");
const previewAccent = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--c-accent").trim());
assert.equal(previewAccent.toLowerCase(), "#1f6feb");
await p.click("button:has-text('Save settings')");
await p.waitForSelector("text=Saved.");
await p.reload();
const savedAccent = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--c-accent").trim());
assert.equal(savedAccent.toLowerCase(), "#1f6feb");
ok("theme previews live, saves, and survives reload");

// custom accent
await p.check("input[name=useCustom]");
await p.fill("input[name=accent]", "#ffcc00");
await p.click("button:has-text('Save settings')");
await p.waitForSelector("text=Saved.");
await p.reload();
const custom = await p.evaluate(() => ({ a: getComputedStyle(document.documentElement).getPropertyValue("--c-accent").trim(), ink: getComputedStyle(document.documentElement).getPropertyValue("--c-accent-ink").trim() }));
assert.match(custom.a, /^#[0-9a-f]{6}$/i);
assert.notEqual(custom.a.toLowerCase(), "#ffcc00", "pure yellow is darkened so buttons and rings stay visible on the white card (checked for every theme in tests/theme.test.ts)");
assert.equal(await p.inputValue("input[name=accent]"), "#ffcc00", "the colour the owner picked is what is saved and shown in the picker");
assert.equal(custom.ink, "#111111", "dark text on a yellow accent");
ok("custom accent saved and text colour adapts");

// light only: no colour-mode switch, and the page stays light
assert.equal(await p.locator("button[aria-label^='Colour mode']").count(), 0);
assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme), "light");
ok("no dark mode");

// calculator
await p.click("nav[aria-label=Main] button:has-text('Calculator')"); // on the phone the Calculator is a dock tab
for (const k of ["2", "+", "3", "="]) await p.click(`dialog[open] button:text-is("${k}")`);
assert.equal((await p.textContent("dialog[open] output")).trim(), "5");
const expr = async () => (await p.textContent("dialog[open] [aria-label='Calculation so far']")).replace(/\s+/g, " ").trim();
assert.equal(await expr(), "2 + 3 =", "the sum is shown, like a real calculator");
await p.keyboard.type("*4");
assert.equal(await expr(), "5 ×", "carries the answer on, and shows the sign");
await p.keyboard.type("=");
assert.equal((await p.textContent("dialog[open] output")).trim(), "20");
assert.equal(await expr(), "5 × 4 =");
await p.keyboard.type("7+8-"); assert.equal(await expr(), "7 + 8 −", "a new sum starts after =; chained signs are all shown");
assert.equal((await p.textContent("dialog[open] output")).trim(), "15", "the running total is the big number");
await p.keyboard.type("*"); assert.equal(await expr(), "7 + 8 ×", "changing the sign replaces it");
await p.keyboard.type("C"); assert.equal(await expr(), "");
await p.keyboard.type("9/0="); assert.equal((await p.textContent("dialog[open] output")).trim(), "Error");
await p.keyboard.type("C2*3=");
await p.screenshot({ path: `${SHOTS}/p0-phone-calc.png` });
await p.keyboard.press("Escape");
ok("calculator adds and takes keyboard input");

// desktop: sidebar, no tabs
const d = await newPage(browser, DESK);
await d.goto(BASE + "/gym/login");
await d.fill("#email", acct.email);
await d.fill("#password", "wrong-password");
await d.click("button:has-text('Log in')");
await d.waitForSelector("form [role=alert]");
assert.match(await d.textContent("form [role=alert]"), /not right/);
await d.fill("#password", acct.password);
await d.click("button:has-text('Log in')");
await enterLoginCode(d, acct.email);
await d.waitForURL("**/gym/app");
assert.ok(await d.locator("aside").isVisible());
assert.equal(await d.locator("nav[aria-label=Main]").last().isVisible(), false, "tab bar hidden on desktop");
await d.screenshot({ path: `${SHOTS}/p0-desktop.png` });
ok("wrong password rejected, login works, desktop shows sidebar only");

// logged-out access is bounced
const anon = await newPage(browser, DESK);
await anon.goto(BASE + "/gym/app/settings");
await anon.waitForURL("**/gym/login");
ok("signed-out visit to the app goes to login");

for (const pg of [p, d, anon]) assert.deepEqual(pg.errors, [], "console errors: " + pg.errors.join(" | "));
ok("no console errors");
await browser.close();
console.log(`\n${results.length} checks passed`);
