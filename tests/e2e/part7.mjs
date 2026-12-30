import fs from "node:fs";
import { launch, newPage, signup, makePhoto, addMember, pay, BASE, PHONE, DESK, SHOTS, assert, enterLoginCode } from "./helpers.mjs";
import { istDate, addMonthsClamped, monthRange } from "../../src/lib/fees-logic.ts";

fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch();
const ok = (n) => console.log("PASS", n);
const photo = `${SHOTS}/big-photo.jpg`;
if (!fs.existsSync(photo)) await makePhoto(browser, photo);
const today = istDate();

const owner = await newPage(browser, DESK);
const acct = await signup(owner, { prefix: "EX" });
const m1 = await addMember(owner, { photo, name: "Meera Joshi", phone: "9800000001" });
const m2 = await addMember(owner, { photo, name: "=HYPERLINK(1)", phone: "9800000002" });
await pay(owner, m1, { amount: 2500, months: 1, method: "upi" });
await pay(owner, m2, { amount: 1500, months: 1, method: "cash" });

// expenses
await owner.goto(BASE + "/gym/app/expenses");
const add = async (cat, amount, note = "", date = today) => {
  await owner.fill("#spent_on", date);
  await owner.selectOption("#category", cat);
  await owner.fill("#amount", String(amount));
  await owner.fill("#note", note);
  await owner.click("button:has-text('Add expense')");
};
await add("Rent", 0);
await owner.waitForSelector("main form [role=alert]");
assert.match(await owner.textContent("main form [role=alert]"), /whole rupees/);
await owner.fill("#amount", "1000");
await owner.evaluate(() => { const i = document.querySelector("#spent_on"); i.removeAttribute("max"); });
await owner.fill("#spent_on", "2099-01-01");
await owner.click("button:has-text('Add expense')");
await owner.waitForFunction(() => /future/.test(document.querySelector("main form [role=alert]")?.textContent ?? ""));
ok("bad amount and future date are refused");

await add("Rent", 1200, "Shop rent");
await owner.waitForSelector("main ul li:has-text('Shop rent')");
await add("Electricity", 300);
await owner.waitForSelector("main ul li:has-text('Electricity')");
let t = await owner.evaluate(() => document.querySelector("main").innerText.replace(/\s+/g, " "));
assert.match(t, /Collected ₹4,000/);
assert.match(t, /Spent ₹1,500/);
assert.match(t, /Left over ₹2,500/);
ok("month shows collected, spent and left over");

// an expense in the previous month stays out of this month
const prev = addMonthsClamped(monthRange(today).start, -1);
await add("Salaries", 9000, "last month", `${prev.slice(0, 8)}15`);
await owner.waitForTimeout(600);
t = await owner.evaluate(() => document.querySelector("main").innerText.replace(/\s+/g, " "));
assert.match(t, /Spent ₹1,500/);
await owner.click("a[aria-label='Previous month']");
await owner.waitForURL(/m=\d{4}-\d{2}/);
t = await owner.evaluate(() => document.querySelector("main").innerText.replace(/\s+/g, " "));
assert.match(t, /Spent ₹9,000/);
assert.match(t, /Short by ₹9,000/);
assert.equal(await owner.locator("a[aria-label='Next month']").count(), 1);
await owner.goto(BASE + "/gym/app/expenses?m=2099-01"); // future month falls back to now
assert.match(await owner.textContent("main"), /Collected/);
ok("months are separate; going back works; a loss reads 'Short by'");

await owner.goto(BASE + "/gym/app/expenses");
await owner.click("button[aria-label^='Delete Electricity']");
await owner.waitForSelector("main ul li:has-text('Electricity')", { state: "detached" });
await owner.waitForTimeout(300);
t = await owner.evaluate(() => document.querySelector("main").innerText.replace(/\s+/g, " "));
assert.match(t, /Spent ₹1,200/);
ok("deleting an expense updates the total");
await owner.screenshot({ path: `${SHOTS}/p7-expenses-desktop.png` });

// reports
await owner.goto(BASE + "/gym/app/reports");
const row = await owner.evaluate(() => [...document.querySelectorAll("tbody tr")].map((r) => r.innerText.replace(/\s+/g, " ")));
assert.equal(row.length, 12);
assert.match(row[0], /₹4,000 ₹1,200 ₹2,800/);
assert.match(row[1], /₹0 ₹9,000 -₹9,000/);
const foot = await owner.evaluate(() => document.querySelector("tfoot").innerText.replace(/\s+/g, " "));
assert.match(foot, /₹4,000 ₹10,200 -₹6,200/);
ok("12 month report adds up");
await owner.screenshot({ path: `${SHOTS}/p7-reports-desktop.png`, fullPage: true });

// exports
const get = (path) => owner.context().request.get(BASE + path);
let r = await get("/gym/app/export/members");
assert.equal(r.status(), 200);
assert.match(r.headers()["content-type"], /text\/csv/);
assert.match(r.headers()["content-disposition"], /attachment; filename="members-/);
let csv = await r.text();
assert.equal(csv.charCodeAt(0), 0xfeff);
assert.match(csv, /EX-1001,Meera Joshi,9800000001/);
assert.match(csv, /'=HYPERLINK\(1\)/);
assert.doesNotMatch(csv, /,=HYPERLINK/);
ok("members CSV opens in Excel (BOM) and spreadsheet formulas are defused");
r = await get(`/gym/app/export/payments?from=${today}&to=${today}`);
csv = await r.text();
assert.equal(csv.trim().split("\r\n").length, 3);
assert.match(csv, /2500,upi,1/);
r = await get(`/gym/app/export/payments?from=2000-01-01&to=2000-12-31`);
assert.equal((await r.text()).trim().split("\r\n").length, 1, "header only for an empty range");
ok("payments CSV respects the date range");

// front desk is shut out
const deskEmail = `d${Date.now()}@example.com`;
await owner.goto(BASE + "/gym/app/staff");
await owner.fill("#sname", "Desk"); await owner.fill("#semail", deskEmail); await owner.fill("#spass", "desk-pass-123");
await owner.click("button:has-text('Add front desk login')");
await owner.waitForSelector("main form [role=status]");
const desk = await newPage(browser, DESK);
await desk.goto(BASE + "/gym/login"); await desk.fill("#email", deskEmail); await desk.fill("#password", "desk-pass-123"); await desk.click("main form button"); await enterLoginCode(desk, deskEmail);
await desk.waitForURL("**/gym/app");
for (const path of ["expenses", "reports"]) { await desk.goto(`${BASE}/gym/app/${path}`); assert.equal(new URL(desk.url()).pathname, "/gym/app"); }
for (const path of ["members", "payments"]) assert.equal((await desk.context().request.get(`${BASE}/gym/app/export/${path}`)).status(), 403);
const anon = await browser.newContext();
assert.equal((await anon.request.get(`${BASE}/gym/app/export/members`)).status(), 403);
ok("front desk and signed-out visitors cannot open expenses, reports or downloads");

// command palette
await owner.goto(BASE + "/gym/app", { waitUntil: "networkidle" });
await owner.keyboard.press("Control+k");
await owner.waitForSelector("dialog[open] input[role=combobox]");
assert.equal(await owner.evaluate(() => document.activeElement?.getAttribute("role")), "combobox");
await owner.keyboard.type("meer");
await owner.waitForSelector("dialog[open] [role=option]:has-text('Meera Joshi')");
await owner.screenshot({ path: `${SHOTS}/p7-palette-desktop.png` });
await owner.keyboard.press("Enter");
await owner.waitForURL(new RegExp(`/gym/app/members/${m1}$`));
await owner.keyboard.press("Control+k");
await owner.keyboard.type("report");
await owner.keyboard.press("Enter");
await owner.waitForURL("**/gym/app/reports");
await owner.keyboard.press("Control+k");
await owner.keyboard.press("Escape");
await owner.waitForSelector("dialog[open]", { state: "detached" });
await owner.keyboard.press("Control+k");
await owner.keyboard.type("9800000002");
await owner.waitForSelector("dialog[open] [role=option]:has-text('EX-1002')");
await owner.keyboard.press("ArrowDown");
ok("Ctrl+K finds a member by name or phone, jumps to a page, closes with Esc");

const ph = await newPage(browser, PHONE);
await ph.goto(BASE + "/gym/login"); await ph.fill("#email", acct.email); await ph.fill("#password", acct.password); await ph.click("main form button"); await enterLoginCode(ph, acct.email);
await ph.waitForURL("**/gym/app");
await ph.click("button[aria-label='Search members and pages']");
await ph.waitForSelector("dialog[open] input");
await ph.fill("dialog[open] input", "meera");
await ph.waitForSelector("dialog[open] [role=option]:has-text('Meera')");
await ph.screenshot({ path: `${SHOTS}/p7-palette-phone.png` });
await ph.click("dialog[open] [role=option]:has-text('Meera')");
await ph.waitForURL(new RegExp(`/gym/app/members/${m1}$`));
await ph.click("button[aria-label^='Menu']"); await ph.waitForSelector("dialog.side[open]");
await ph.screenshot({ path: `${SHOTS}/p7-menu-phone.png` });
ok("palette works by tapping on the phone");

for (const p of [owner, desk, ph]) assert.deepEqual(p.errors.filter((e) => !/caret-color|Failed to load resource/.test(e)), [], "console errors");
ok("no console errors");
await browser.close();
