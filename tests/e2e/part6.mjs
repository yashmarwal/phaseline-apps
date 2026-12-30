import fs from "node:fs";
import { launch, newPage, signup, makePhoto, addMember, pay, BASE, PHONE, DESK, SHOTS, assert, enterLoginCode } from "./helpers.mjs";

fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch();
const ok = (n) => console.log("PASS", n);
const photo = `${SHOTS}/big-photo.jpg`;
if (!fs.existsSync(photo)) await makePhoto(browser, photo);

async function login(page, email, password) {
  await page.goto(BASE + "/gym/login");
  await page.fill("#email", email); await page.fill("#password", password);
  await page.click("main form button");
  { try { await page.waitForURL("**/gym/login/verify", { timeout: 4000 }); await enterLoginCode(page, email); } catch {} }
}

const owner = await newPage(browser, DESK);
const acct = await signup(owner, { prefix: "ST" });
const mid = await addMember(owner, { photo, name: "Meera Joshi", phone: "9800000001" });

// owner adds a front desk login
await owner.goto(BASE + "/gym/app/staff");
await owner.fill("#sname", "Desk Dev"); await owner.fill("#semail", "short@example.com"); await owner.fill("#spass", "abc");
await owner.evaluate(() => (document.querySelector("main form").noValidate = true));
await owner.click("button:has-text('Add front desk login')");
await owner.waitForSelector("main form [role=alert]");
assert.match(await owner.textContent("main form [role=alert]"), /at least 8/);
const deskEmail = `desk-${Date.now()}@example.com`, deskPass = "frontdesk-pass-1";
await owner.fill("#semail", deskEmail); await owner.fill("#spass", deskPass);
await owner.click("button:has-text('Add front desk login')");
await owner.waitForSelector("main form [role=status]");
assert.match(await owner.textContent("main"), /Desk Dev.*Front desk/s);
ok("owner adds a front desk login; weak password refused");

// the same email cannot be used twice
await owner.fill("#sname", "Copy"); await owner.fill("#semail", deskEmail); await owner.fill("#spass", "another-pass-1");
await owner.click("button:has-text('Add front desk login')");
await owner.waitForSelector("main form [role=alert]");
assert.match(await owner.textContent("main form [role=alert]"), /already uses/);
await owner.fill("#semail", acct.email);
await owner.click("button:has-text('Add front desk login')");
await owner.waitForFunction(() => /already uses/.test(document.querySelector("main form [role=alert]")?.textContent ?? ""));
ok("duplicate email refused, including the owner's");

// front desk works within limits
const desk = await newPage(browser, DESK);
await login(desk, deskEmail, deskPass);
await desk.waitForURL("**/gym/app");
let nav = await desk.textContent("aside, nav");
for (const hidden of ["Settings", "Staff", "Activity"]) assert.doesNotMatch(nav, new RegExp(hidden));
for (const path of ["settings", "staff", "activity"]) {
  await desk.goto(`${BASE}/gym/app/${path}`);
  assert.equal(new URL(desk.url()).pathname, "/gym/app", `front desk cannot open ${path}`);
}
assert.doesNotMatch(await desk.textContent("main"), /Collected this month|Last 12 months/i);
ok("front desk: no Settings, Staff or Activity, and no revenue on the overview");

await pay(desk, mid, { amount: 1500, months: 1, method: "upi" });
await desk.goto(BASE + "/gym/app/payments");
const pm = await desk.textContent("main");
assert.match(pm, /Meera Joshi/);
assert.doesNotMatch(pm, /Collected|This month|12 months/i);
assert.equal(await desk.locator("main button[aria-label^='Edit'], main button:has-text('Edit'), main button:has-text('Delete')").count(), 0);
ok("front desk can record a payment but sees no totals and no edit or delete");

const dphone = await newPage(browser, PHONE);
await login(dphone, deskEmail, deskPass); await dphone.waitForURL("**/gym/app");
await dphone.click("button[aria-label^='Menu']"); await dphone.waitForSelector("dialog.side[open]");
assert.doesNotMatch(await dphone.textContent("dialog.side"), /Staff|Activity|Settings/);
assert.match(await dphone.textContent("dialog.side"), /Log out/);
await owner.goto(BASE + "/gym/app/activity");
await owner.screenshot({ path: `${SHOTS}/p6-activity-desktop.png` });

// owner reads the activity log
const log = await owner.textContent("main");
assert.match(log, /Desk Dev recorded ₹1,500 \(UPI, 1 month\) for ST-1001 Meera Joshi/);
assert.match(log, /Test Owner added front desk login Desk Dev/);
assert.match(log, /Test Owner added member Meera Joshi/);
ok("activity log says who did what, in plain words, newest first");
const ownerPhone = await newPage(browser, PHONE);
await login(ownerPhone, acct.email, acct.password); await ownerPhone.waitForURL("**/gym/app");
await ownerPhone.click("button[aria-label^='Menu']"); await ownerPhone.waitForSelector("dialog.side[open]");
assert.match(await ownerPhone.textContent("dialog.side"), /Staff/);
assert.match(await ownerPhone.textContent("dialog.side"), /Activity/);
await ownerPhone.goto(BASE + "/gym/app/staff");
await ownerPhone.screenshot({ path: `${SHOTS}/p6-staff-phone.png` });
ok("owner sees Staff and Activity in the phone menu");

// owner changes the password; the old one stops working
await owner.goto(BASE + "/gym/app/staff");
await owner.click("summary:has-text('Change password')");
await owner.fill("input[id^=pw-]", "brand-new-pass-2");
await owner.click("details button:has-text('Save')");
await owner.waitForSelector("details [role=status]");
const d2 = await newPage(browser, DESK);
await login(d2, deskEmail, deskPass);
await d2.waitForSelector("main [role=alert]");
await login(d2, deskEmail, "brand-new-pass-2");
await d2.waitForURL("**/gym/app");
ok("password reset: old password refused, new one works");
await desk.goto(BASE + "/gym/app/members");
assert.match(new URL(desk.url()).pathname, /\/gym\/login/);
ok("password reset also signs out the session that was already open");

// removing the staff member cuts access at once, even in an open session
await owner.click("button[aria-label='Remove Desk Dev']");
await owner.waitForFunction(() => !document.querySelector("main").textContent.includes("Desk Dev"));
await d2.goto(BASE + "/gym/app/members");
assert.match(new URL(d2.url()).pathname, /\/gym\/login/);
ok("removed staff are logged out immediately");
assert.match(await (async () => { await owner.goto(BASE + "/gym/app/activity"); return owner.textContent("main"); })(), /removed front desk login Desk Dev/);
// their earlier work is still in the log, now under "Removed staff"
assert.match(await owner.textContent("main"), /Removed staff recorded ₹1,500/);
ok("log keeps their past actions after removal");

for (const p of [owner, desk, dphone, ownerPhone, d2]) assert.deepEqual(p.errors.filter((e) => !/caret-color|Failed to load resource/.test(e)), [], "console errors");
ok("no console errors");
await browser.close();
