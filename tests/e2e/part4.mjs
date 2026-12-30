import fs from "node:fs";
import { launch, newPage, signup, makePhoto, addMember, BASE, PHONE, DESK, SHOTS, assert, enterLoginCode } from "./helpers.mjs";

fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch();
const ok = (n) => console.log("PASS", n);
const photo = `${SHOTS}/big-photo.jpg`;
if (!fs.existsSync(photo)) await makePhoto(browser, photo);

const owner = await newPage(browser, PHONE);
const acct = await signup(owner, { prefix: "TR" });
await owner.goto(BASE + "/gym/app/trials");
const link = await owner.textContent("main .card");
const slug = (link.match(/http:\/\/([a-z0-9-]+)\.localhost:3300/) || [])[1]; // each gym's trial page is its own address: <name>.<TRIAL_DOMAIN>
assert.ok(slug, "trial link is shown");
{ const w = await newPage(browser, PHONE); await w.goto(`http://${slug}.localhost:3300/`); assert.match(await w.textContent("main"), /Book a free trial/, "the gym's own address opens its trial page"); await w.close(); }
assert.match(await owner.textContent("main"), /No new requests/);
ok("trials page shows the public link and an empty state");

// unknown gym
const v = await newPage(browser, PHONE);
const r404 = await v.goto(BASE + "/gym/t/no-such-gym-xyz");
assert.equal(r404.status(), 404);
ok("unknown gym page is 404");

// a visitor submits the form (not signed in)
await v.goto(`${BASE}/gym/t/${slug}`);
assert.match(await v.textContent("h1"), new RegExp(acct.gym.split(" ")[0]));
await v.screenshot({ path: `${SHOTS}/p4-form-phone.png` });
await v.fill("#name", "Riya Sharma");
await v.fill("#phone", "98111 22233");
await v.evaluate(() => (document.querySelector("main form").noValidate = true)); // reach the server check
await v.click("button:has-text('Book my free trial')");
await v.waitForSelector("form [role=alert]");
assert.match(await v.textContent("form [role=alert]"), /pick the time/);
assert.equal(await v.inputValue("#name"), "Riya Sharma", "typed values survive an error");
await v.evaluate(() => (document.querySelector("main form").noValidate = false));
await v.click("label:has-text('Evening')");
await v.click("button:has-text('Book my free trial')");
await v.waitForSelector("[role=status]");
assert.match(await v.textContent("[role=status]"), /Your request is in/);
await v.screenshot({ path: `${SHOTS}/p4-thanks-phone.png` });
ok("visitor can request a trial; missing shift is explained, typed values kept");

// same phone again is blocked, in a fresh visitor session
const v2 = await newPage(browser, PHONE);
await v2.goto(`${BASE}/gym/t/${slug}`);
await v2.fill("#name", "Riya Again");
await v2.fill("#phone", "9811122233");
await v2.click("label:has-text('Morning')");
await v2.click("button:has-text('Book my free trial')");
await v2.waitForSelector("form [role=alert]");
assert.match(await v2.textContent("form [role=alert]"), /already asked/);
ok("same phone cannot ask twice");

// bad phone, bad email
await v2.fill("#phone", "12345");
await v2.click("button:has-text('Book my free trial')");
await v2.waitForFunction(() => /10 digit/.test(document.querySelector("form [role=alert]")?.textContent ?? ""));
await v2.fill("#phone", "9000000001");
await v2.fill("#email", "nope");
await v2.evaluate(() => document.querySelector("form").noValidate = true);
await v2.click("button:has-text('Book my free trial')");
await v2.waitForFunction(() => /email/i.test(document.querySelector("form [role=alert]")?.textContent ?? ""));
ok("bad phone and bad email are refused");

// honeypot: pretends success but stores nothing
const bot = await newPage(browser, PHONE);
await bot.goto(`${BASE}/gym/t/${slug}`);
await bot.fill("#name", "Robo Bot"); await bot.fill("#phone", "9000000002");
await bot.click("label:has-text('Morning')");
await bot.evaluate(() => { document.querySelector("input[name=website]").value = "http://spam"; });
await bot.click("button:has-text('Book my free trial')");
await bot.waitForSelector("[role=status]");
ok("honeypot submit looks fine to a bot");

// admin sees only the real one, with owner email logged
await owner.goto(BASE + "/gym/app/trials");
let t = await owner.textContent("main");
assert.match(t, /Riya Sharma/);
assert.doesNotMatch(t, /Robo Bot/);
assert.match(t, /Evening/);
ok("owner sees the request; the bot one is not stored");

// already-a-member phone is blocked
await addMember(owner, { photo, name: "Existing Member", phone: "9333344444" });
await v2.goto(`${BASE}/gym/t/${slug}`);
await v2.fill("#name", "Someone"); await v2.fill("#phone", "93333 44444");
await v2.click("label:has-text('Morning')");
await v2.click("button:has-text('Book my free trial')");
await v2.waitForSelector("form [role=alert]");
assert.match(await v2.textContent("form [role=alert]"), /already registered as a member/);
ok("a current member's phone is refused");

// convert to member in one step
await owner.goto(BASE + "/gym/app/trials");
await owner.screenshot({ path: `${SHOTS}/p4-trials-phone.png` });
await owner.click("a:has-text('Make member')");
await owner.waitForURL(/members\/new\?trial=/);
assert.equal(await owner.inputValue("#name"), "Riya Sharma");
assert.equal(await owner.inputValue("#phone"), "9811122233");
await owner.setInputFiles('input[type=file][accept="image/*"]:not([capture])', photo);
await owner.waitForSelector("text=Saved size");
await owner.click("button:has-text('Add member')");
await owner.waitForURL(/\/gym\/app\/members\/[0-9a-f-]{36}$/);
assert.match(await owner.textContent("main"), /TR-1002/);
await owner.goto(BASE + "/gym/app/trials");
t = await owner.textContent("main");
assert.match(t, /Became members/);
assert.match(t, /No new requests/);
ok("trial turns into member TR-1002 in one step and moves to 'Became members'");

// the same phone is now a member, so the form refuses it
await v2.goto(`${BASE}/gym/t/${slug}`);
await v2.fill("#name", "Riya"); await v2.fill("#phone", "9811122233");
await v2.click("label:has-text('Morning')");
await v2.click("button:has-text('Book my free trial')");
await v2.waitForSelector("form [role=alert]");
ok("converted phone cannot be reused");

// remove frees the number
await v2.goto(`${BASE}/gym/t/${slug}`);
await v2.fill("#name", "Temp Person"); await v2.fill("#phone", "9444455555");
await v2.click("label:has-text('Morning')");
await v2.click("button:has-text('Book my free trial')");
await v2.waitForSelector("[role=status]");
await owner.goto(BASE + "/gym/app/trials");
await owner.click("button[aria-label='Remove request from Temp Person']");
await owner.waitForFunction(() => !document.querySelector("main").textContent.includes("Temp Person"));
ok("owner can remove a request");

// tenant isolation: another gym cannot convert or see this gym's trials
const other = await newPage(browser, PHONE);
await signup(other, { prefix: "OT" });
await other.goto(BASE + "/gym/app/trials");
assert.doesNotMatch(await other.textContent("main"), /Riya|Temp/);
await other.goto(BASE + "/gym/app/members/new?trial=00000000-0000-0000-0000-000000000000");
assert.equal(await other.inputValue("#name"), "");
ok("another gym sees none of it");

// nav: Trials tab on phone, link on desktop
assert.ok(await owner.locator("nav a:has-text('Trials')").count() > 0);
const d = await newPage(browser, DESK);
await d.goto(BASE + "/gym/login");
await d.fill("#email", acct.email); await d.fill("#password", acct.password);
await d.click("main button[type=submit], main button:has-text('Log in')");
await enterLoginCode(d, acct.email);
await d.waitForURL("**/gym/app**");
await d.goto(BASE + "/gym/app/trials");
await d.screenshot({ path: `${SHOTS}/p4-trials-desktop.png` });
const dv = await newPage(browser, DESK);
await dv.goto(`${BASE}/gym/t/${slug}`);
await dv.screenshot({ path: `${SHOTS}/p4-form-desktop.png` });
ok("desktop screens captured");

for (const p of [owner, v, v2, bot, other, d, dv]) assert.deepEqual(p.errors.filter((e) => !/caret-color|404|Failed to load resource/.test(e)), [], "console errors");
ok("no console errors");
await browser.close();
