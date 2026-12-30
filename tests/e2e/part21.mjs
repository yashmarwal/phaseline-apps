// Fixes after the first live test: login code step, back button on menus and sheets, plan prices, install guide,
// in-page camera, icons and share pictures, chart month labels.
// Run: BASE=http://localhost:3300 DATABASE_URL=... node --env-file=.env.local --env-file=tests/e2e/test.env tests/e2e/part21.mjs
import fs from "node:fs";
import { chromium } from "playwright";
import { launch, newPage, signup, makePhoto, addMember, pay, enterLoginCode, BASE, PHONE, DESK, SHOTS, assert } from "./helpers.mjs";

const ok = (n) => console.log("PASS", n);
fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch();
const photo = `${SHOTS}/big-photo.jpg`;
if (!fs.existsSync(photo)) await makePhoto(browser, photo);
const noMenu = (p) => p.waitForFunction(() => !document.querySelector("dialog[open]"));

// 1. icons and share pictures are the Spotter OS ones, with no cookie needed
for (const u of ["/gym/icon/192", "/gym/icon/512", "/gym/icon/512?maskable=1", "/gym/icon/180", "/icon.png", "/apple-icon.png", "/opengraph-image", "/favicon.ico"]) {
  const r = await fetch(BASE + u);
  assert.equal(r.status, 200, u);
  assert.match(r.headers.get("content-type") ?? "", /image\//, u);
  assert.ok((await r.arrayBuffer()).byteLength > 500, u + " is not empty");
}
assert.equal((await fetch(BASE + "/gym/icon/100")).status, 404);
const mf = await (await fetch(BASE + "/manifest.webmanifest")).json();
assert.equal(mf.name, "Spotter OS");
assert.ok(mf.icons.every((i) => i.src.startsWith("/gym/icon/")));
const home = await (await fetch(BASE + "/gym")).text();
assert.match(home, /rel="icon"/); assert.match(home, /rel="apple-touch-icon"/);
assert.ok((await fetch(BASE + "/brand/spotter-os-mark-white.png")).ok, "email logo is served");
ok("icons, favicon, apple icon, share picture and email logo are served without logging in");

// 2. the owner sets a price per plan; the payment form starts from it and stays editable
const p = await newPage(browser, PHONE);
const a = await signup(p, { prefix: "PR" });
await p.goto(BASE + "/gym/app/settings");
await p.fill("input[name=price_1]", "1,500");
await p.fill("input[name=price_12]", "12000");
await p.uncheck("input[name=months][value='3']");
assert.equal(await p.locator("input[name=price_3]").count(), 0, "no price box for a plan that is not offered");
await p.fill("input[name=price_1]", "15x");
await p.click("button:has-text('Save settings')");
await p.waitForSelector("text=whole number of rupees");
await p.fill("input[name=price_1]", "1,500");
await p.click("button:has-text('Save settings')");
await p.waitForSelector("p[role=status]:has-text('Saved')");
await p.reload();
assert.equal(await p.inputValue("input[name=price_1]"), "1500");
assert.equal(await p.inputValue("input[name=price_12]"), "12000");
const mid = await addMember(p, { name: "Price Test", photo, select: { plan: "Monthly" } });
await p.goto(BASE + "/gym/app/members/" + mid);
await p.click("main button:has-text('Record payment')");
const dlg = p.locator("dialog[open]");
const amt = dlg.locator("input[name=amount]");
assert.equal(await amt.inputValue(), "1500", "starts from the Monthly price");
await dlg.locator('label:has-text("Annual")').first().click();
assert.equal(await amt.inputValue(), "12000", "changing the plan changes the suggested price");
await amt.fill("11000"); // a discount for this member
await dlg.locator('label:has-text("Monthly")').first().click();
assert.equal(await amt.inputValue(), "11000", "an amount the owner typed is not overwritten");
await dlg.locator('label:has-text("Annual")').first().click();
await dlg.locator("button:has-text('Save payment')").click();
await p.waitForSelector("dialog[open]", { state: "detached" });
assert.match(await p.locator("main").innerText(), /11,000/);
ok("plan prices: saved, validated, prefilled in the payment form, editable per member");

// 2b. the same mobile number twice: ask first, one tap to carry on, edits only ask when the number changes
await addMember(p, { name: "Alpha Twin", phone: "98110 00001", photo });
await p.goto(BASE + "/gym/app/members/new");
await p.setInputFiles('input[type=file][accept="image/*"]:not([capture])', photo);
await p.waitForSelector("text=Saved size");
await p.fill("#name", "Beta Twin"); await p.fill("#phone", "9811000001");
await p.click("button:has-text('Add member')");
await p.waitForSelector("[role=alert]:has-text('Alpha Twin')");
assert.match(await p.locator("[role=alert]").first().innerText(), /already has this mobile number/);
assert.ok(p.url().endsWith("/members/new"), "nothing was saved yet");
assert.equal(await p.inputValue("#name"), "Beta Twin", "what was typed is kept");
await p.click("button:has-text('Add anyway')");
await p.waitForURL(/\/gym\/app\/members\/[0-9a-f-]{36}$/);
const beta = p.url().split("/").pop();
await p.goto(BASE + "/gym/app/members/" + beta + "/edit");
await p.fill("#notes", "no change to the number");
await p.click("button:has-text('Save changes')");
await p.waitForURL(new RegExp(beta + "$"));
await p.goto(BASE + "/gym/app/members/" + beta + "/edit");
await p.fill("#phone", "9811000002");
await p.click("button:has-text('Save changes')");
await p.waitForURL(new RegExp(beta + "$"));
await p.goto(BASE + "/gym/app/members/" + beta + "/edit");
await p.fill("#phone", "9811000001");
await p.click("button:has-text('Save changes')");
await p.waitForSelector("[role=alert]:has-text('Alpha Twin')");
await p.click("button:has-text('Save anyway')");
await p.waitForURL(new RegExp(beta + "$"));
ok("same mobile number: warns naming the other member, Add anyway carries on, edits warn only when the number changes");

// 2c. a replaced logo shows at once (the picture's address changes with each new logo)
const logoSrc = async () => p.locator("header img[src*='/gym/logo/']").first().getAttribute("src");
await p.goto(BASE + "/gym/app/settings");
await p.setInputFiles('input[type=file][accept="image/*"]:not([capture])', photo);
await p.waitForSelector("text=Saved size");
await p.click("button:has-text('Save settings')");
await p.waitForSelector("p[role=status]:has-text('Saved')");
await p.goto(BASE + "/gym/app");
const first = await logoSrc();
assert.match(first, /\?v=2$/);
const bytes1 = Buffer.from(await (await fetch(BASE + first)).arrayBuffer());
const photo2 = `${SHOTS}/small-photo.jpg`;
await makePhoto(browser, photo2, 300, 300);
await p.goto(BASE + "/gym/app/settings");
await p.setInputFiles('input[type=file][accept="image/*"]:not([capture])', photo2);
await p.waitForSelector("text=Saved size");
await p.click("button:has-text('Save settings')");
await p.waitForSelector("p[role=status]:has-text('Saved')");
await p.goto(BASE + "/gym/app");
const second = await logoSrc();
assert.match(second, /\?v=3$/, "the address changed, so no browser or CDN keeps the old picture");
assert.notDeepEqual(Buffer.from(await (await fetch(BASE + second)).arrayBuffer()), bytes1);
ok("replacing the logo changes its address and the new picture is served");

// 3. chart month labels do not wrap on a phone
await p.goto(BASE + "/gym/app/payments");
const labels = p.locator('ol[aria-label^="Money collected"] li > span[aria-hidden="true"]');
const n = await labels.count();
assert.ok(n >= 6);
for (let i = 0; i < n; i++) {
  const t = (await labels.nth(i).locator("span:visible").innerText()).trim();
  assert.equal(t.length, 1, "one letter per month on a phone, got " + t);
  assert.ok((await labels.nth(i).boundingBox()).height < 16, "label is one line");
}
ok("chart month labels are single letters on a phone and stay on one line");

// 4. Back closes the menu and the quick-add sheet; following a link from them leaves a clean history
await p.goto(BASE + "/gym/app");
const start = p.url();
await p.click("button[aria-label^=Menu]");
await p.waitForSelector("dialog.side[open]");
await p.goBack();
await noMenu(p);
assert.equal(p.url(), start, "Back from the menu stays on the page");
await p.click("button[aria-label^=Menu]");
await p.click("dialog.side[open] a:has-text('Expenses')");
await p.waitForURL("**/gym/app/expenses");
await noMenu(p);
await p.goBack();
await p.waitForURL(start);
assert.equal(await p.locator("dialog[open]").count(), 0, "Back after using a menu link returns to the earlier page, not an open menu");
await p.goForward();
await p.waitForURL("**/gym/app/expenses");
await p.goBack(); await p.waitForURL(start);
await p.click("button[aria-label='Quick add']");
await p.waitForSelector("dialog[open]");
await p.goBack();
await noMenu(p);
assert.equal(p.url(), start);
await p.click("button[aria-label='Quick add']");
await p.click("dialog[open] a:has-text('Add member')");
await p.waitForURL("**/members/new");
await p.goBack();
await p.waitForURL(start);
assert.equal(await p.locator("dialog[open]").count(), 0);
await p.keyboard.press("Control+k");
await p.waitForSelector("dialog[open]");
await p.goBack();
await noMenu(p);
assert.equal(p.url(), start);
ok("Back closes the menu, quick-add and search; links inside them leave a clean history");

// 5. install: Android/desktop guide and iPhone picture guide
await p.click("button[aria-label^=Menu]");
await p.click("dialog.side[open] button:has-text('Install app')");
await p.waitForSelector("dialog[open]:has(h2:text('Install the app'))");
assert.match(await p.locator("dialog[open]").last().innerText(), /Tap Install app/);
await p.screenshot({ path: `${SHOTS}/p21-install-android.png` });
const ios = await newPage(browser, PHONE, { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1", hasTouch: true });
await signup(ios, { prefix: "IO" });
await ios.goto(BASE + "/gym/app");
await ios.click("button[aria-label^=Menu]");
await ios.click("dialog.side[open] button:has-text('Install app')");
await ios.waitForSelector("dialog[open]:has(h2:text('Add to Home Screen'))");
const guide = await ios.locator("dialog[open]").last().innerText();
assert.match(guide, /Add to Home Screen/); assert.match(guide, /Share button/); assert.match(guide, /Safari/);
await ios.screenshot({ path: `${SHOTS}/p21-install-ios.png` });
ok("Install app: browser menu guide on Android, Share > Add to Home Screen guide on iPhone");

// 6. login asks for the emailed code (wrong code refused, new code on request, then in)
const ctx = p.context();
await ctx.clearCookies();
await p.goto(BASE + "/gym/login");
await p.fill("#email", a.email); await p.fill("#password", a.password);
await p.click("main form button:has-text('Log in')");
await p.waitForURL("**/gym/login/verify");
await p.goto(BASE + "/gym/app");
assert.match(p.url(), /\/gym\/login/, "the password alone does not open the app");
await p.fill("#email", a.email); await p.fill("#password", a.password);
await p.click("main form button:has-text('Log in')");
await p.waitForURL("**/gym/login/verify");
await p.fill("#code", "000000");
await p.click("main form button:has-text('Log in')");
await p.waitForSelector("[role=alert]:has-text('not right')");
await p.click("button:has-text('Send a new code')");
await p.waitForSelector("[role=alert]:has-text('Wait')");
await enterLoginCode(p, a.email);
await p.waitForURL("**/gym/app**");
ok("login: password then emailed code; wrong code refused; resend cooldown; correct code opens the app");

// 7. camera inside the page (fake camera): the form is not left, the picture is squared and compressed
const camBrowser = await chromium.launch({ executablePath: process.env.CHROME || "C:/Users/yash/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe", args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const c = await newPage(camBrowser, PHONE, { permissions: ["camera"] });
await signup(c, { prefix: "CM" });
await c.goto(BASE + "/gym/app/members/new");
await c.evaluate(() => { window.__same = 1; });
await c.click("button:has-text('Take photo')");
await c.waitForSelector("dialog[aria-label='Take a photo'][open]");
await c.waitForFunction(() => document.querySelector("dialog[open] video")?.videoWidth > 0);
await c.screenshot({ path: `${SHOTS}/p21-camera.png` });
await c.click("dialog[open] button:has-text('Back camera')");
await c.waitForSelector("dialog[open] button:has-text('Front camera')");
await c.waitForFunction(() => document.querySelector("dialog[open] video")?.videoWidth > 0 && !document.querySelector("dialog[open] video").className.includes("scaleX"));
await c.click("dialog[open] button:has-text('Capture')");
await c.waitForSelector("text=Saved size");
await c.waitForFunction(() => !document.querySelector("dialog[open]"));
assert.equal(await c.evaluate(() => window.__same), 1, "the page was not reloaded");
await c.fill("#name", "Camera Person"); await c.fill("#phone", "98765 43210");
await c.click("button:has-text('Add member')");
await c.waitForURL(/\/gym\/app\/members\/[0-9a-f-]{36}$/);
await c.close(); await camBrowser.close();
ok("Take photo works inside the page and the member is saved with it");

// 8. camera blocked: falls back to the phone's own camera input
const d = await newPage(browser, PHONE);
await signup(d, { prefix: "NC" });
await d.goto(BASE + "/gym/app/members/new");
await d.evaluate(() => { Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: () => Promise.reject(new DOMException("no", "NotAllowedError")) }); });
const chooser = d.waitForEvent("filechooser");
await d.click("button:has-text('Take photo')");
await chooser;
ok("camera refused: the phone's own camera input opens instead");

for (const pg of [p, ios, d]) assert.deepEqual(pg.errors.filter((e) => !/Failed to load resource|NotAllowed|favicon/.test(e)), [], "no browser errors");
await browser.close();
