import fs from "node:fs";
import { launch, newPage, signup, makePhoto, addMember, pay, BASE, PHONE, DESK, SHOTS, assert } from "./helpers.mjs";
import { istDate, addMonthsClamped } from "../../src/lib/fees-logic.ts";

fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch();
const ok = (n) => console.log("PASS", n);
const photo = `${SHOTS}/big-photo.jpg`;
if (!fs.existsSync(photo)) await makePhoto(browser, photo);
const today = istDate();

const p = await newPage(browser, PHONE);
await signup(p, { prefix: "PF" });
const due = async (id) => { await p.goto(`${BASE}/gym/app/members/${id}`); return (await p.textContent("main")).match(/Next due date\s*(\d+ \w+ \d{4})/)?.[1]; };
const main = async () => p.textContent("main");

// 1. month-end clamp, plain and leap year
const jan31 = await addMember(p, { photo, name: "Jan Thirtyone", extra: { due_date: "2026-01-31" } });
await pay(p, jan31, { amount: 1000, months: 1 });
assert.equal(await due(jan31), "28 Feb 2026");
const jan31leap = await addMember(p, { photo, name: "Leap Year", phone: "9000000001", extra: { due_date: "2028-01-31" } });
await pay(p, jan31leap, { amount: 1000, months: 1 });
assert.equal(await due(jan31leap), "29 Feb 2028");
ok("Jan 31 + 1 month = 28 Feb, and 29 Feb in a leap year");

// 2. late payment does not shift the cycle (due on the 1st, paid today)
const firstOfMonth = today.slice(0, 8) + "01";
const late = await addMember(p, { photo, name: "Late Payer", phone: "9000000002", extra: { due_date: firstOfMonth } });
await pay(p, late, { amount: 1500, months: 1 });
assert.equal(await due(late), new Date(addMonthsClamped(firstOfMonth, 1) + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }));
ok("paying late keeps the billing cycle (due on the 1st stays the 1st)");

// 3. first payment counts from the joined date, not from today
const joined = addMonthsClamped(today, -1);
const first = await addMember(p, { photo, name: "First Timer", phone: "9000000003", extra: { joined_at: joined } });
assert.match(await main(), /No payment yet/);
await pay(p, first, { amount: 3000, months: 3 });
const expectFirst = new Date(addMonthsClamped(joined, 3) + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
assert.equal(await due(first), expectFirst);
ok("first payment counts from the joined date");

// 4. plan label and last amount follow the payment
const txt = await main();
assert.match(txt, /PlanQuarterly/);
assert.match(txt, /Last amount paid₹3,000/);
ok("plan label and last amount are overwritten by the payment");

// 5. a payment that does not reach the future leaves the member overdue, and the dialog warns
const behind = await addMember(p, { photo, name: "Far Behind", phone: "9000000004", extra: { due_date: addMonthsClamped(today, -4) } });
await p.goto(`${BASE}/gym/app/members/${behind}`);
await p.click("main button:has-text('Record payment')");
await p.waitForSelector("dialog[open] :text('already passed')");
await p.fill("dialog[open] input[name=amount]", "1000");
await p.click("dialog[open] button:has-text('Save payment')");
await p.waitForSelector("dialog[open]", { state: "detached" });
assert.match(await main(), /Overdue \d+ days/);
ok("a part-payment leaves the member overdue, with a warning beforehand");
await p.screenshot({ path: `${SHOTS}/p2-overdue-profile.png` });

// 6. choosing 6 months brings them up to date, and the warning goes
await p.click("main button:has-text('Record payment')");
await p.locator("dialog[open] label:has-text('Half-Yearly')").first().click();
assert.equal(await p.locator("dialog[open] :text('already passed')").count(), 0);
await p.keyboard.press("Escape");
await p.waitForTimeout(400); // the closing dialog steps the browser history back; let that finish before going to another page
ok("dialog preview updates with the months chosen");

// 7. amount validation
const v = await addMember(p, { photo, name: "Validation", phone: "9000000005" });
for (const bad of ["0", "12.5", "abc", "-100"]) {
  await p.goto(`${BASE}/gym/app/members/${v}`);
  await p.click("main button:has-text('Record payment')");
  await p.fill("dialog[open] input[name=amount]", bad);
  await p.click("dialog[open] button:has-text('Save payment')");
  await p.waitForSelector("dialog[open] [role=alert]:has-text('whole rupees')");
}
assert.match(await (await p.goto(`${BASE}/gym/app/members/${v}`), main()), /No payments recorded yet/);
ok("zero, decimal, text and negative amounts are rejected and nothing is saved");

// 8. duplicate within 10 seconds is ignored
const dup = await addMember(p, { photo, name: "Double Click", phone: "9000000006" });
await pay(p, dup, { amount: 1200, months: 1 });
await p.click("main button:has-text('Record payment')");
await p.fill("dialog[open] input[name=amount]", "1200");
await p.click("dialog[open] label:has-text('Cash')");
await p.click("dialog[open] button:has-text('Save payment')");
await p.waitForSelector("dialog[open] :text('was not added again')");
await p.keyboard.press("Escape");
await p.goto(`${BASE}/gym/app/members/${dup}`);
assert.equal(await p.locator("main table tbody tr").count(), 1);
ok("the same payment twice within 10 seconds is recorded once");

// 9. edit changes amount and method only; delete removes the record only
await p.goto(`${BASE}/gym/app/members/${jan31}`);
const before = await due(jan31);
await p.goto(`${BASE}/gym/app/members/${jan31}`);
await p.setViewportSize(DESK);
await p.click("main table button[aria-label^='Edit payment']");
await p.fill("dialog[open] input[name=amount]", "1100");
await p.selectOption("dialog[open] select[name=method]", "upi");
await p.click("dialog[open] button:has-text('Save')");
await p.waitForSelector("dialog[open]", { state: "detached" });
assert.match(await main(), /₹1,100/);
assert.equal(await due(jan31), before);
await p.click("main table button[aria-label^='Delete payment']");
await p.click("dialog[open] button:has-text('Delete payment')");
await p.waitForSelector("main :text('No payments recorded yet')");
assert.equal(await due(jan31), before);
ok("editing or deleting a payment never moves the due date");

// 10. payments page: totals count this month's payments, in rupees, in India time
await p.goto(BASE + "/gym/app/payments");
const t = await main();
// recorded and still present: 1000 (leap) + 1500 + 3000 + 1000 + 1200 = 7700
assert.match(t, /Collected this month\s*₹7,700/);
assert.match(t, /Last 12 months\s*₹7,700/);
await p.screenshot({ path: `${SHOTS}/p2-payments-desktop.png`, fullPage: true });
ok("monthly and 12 month totals add up");

// 11. record from the payments page through the member picker
await p.fill("dialog:not([open]) input", "x").catch(() => {});
await p.click("main button:has-text('Record payment')");
await p.fill("dialog[open] input[type=search]", "Validation");
await p.click("dialog[open] button:has-text('Validation')");
await p.waitForURL(/\?pay=1$/);
await p.waitForSelector("dialog[open] input[name=amount]");
ok("payments page finds a member and opens their payment form");
await p.keyboard.press("Escape");

// 12. phone layout
await p.setViewportSize(PHONE);
await p.goto(BASE + "/gym/app/payments");
await p.screenshot({ path: `${SHOTS}/p2-payments-phone.png` });
await p.goto(`${BASE}/gym/app/members/${first}`);
await p.click("main button:has-text('Record payment')");
await p.screenshot({ path: `${SHOTS}/p2-pay-sheet-phone.png` });
ok("phone screens captured");

assert.deepEqual(p.errors.filter((e) => !/caret-color/.test(e)), [], p.errors.join(" | "));
ok("no console errors");
await browser.close();
