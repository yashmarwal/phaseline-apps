import { chromium } from "playwright";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import pg from "pg";

export const BASE = process.env.BASE || "http://localhost:3200";
export const SHOTS = process.env.SHOTS || "C:/Users/yash/AppData/Local/Temp/claude/s/720454575313/scratchpad/shots";
export const PHONE = { width: 390, height: 844 };
export const DESK = { width: 1280, height: 800 };

export async function launch() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || "C:/Users/yash/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe" });
  return browser;
}

/** New context with console error capture. */
export async function newPage(browser, viewport, opts = {}) {
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`; // each test browser looks like its own visitor to the rate limiter
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, extraHTTPHeaders: { "x-forwarded-for": ip }, ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  page.errors = errors;
  return page;
}

export const uid = () => Math.random().toString(36).slice(2, 8);

export async function signup(page, { gym = "Iron Temple " + uid(), prefix = "IT", email = `o-${uid()}@example.com`, password = "correct-horse-1" } = {}) {
  await page.goto(BASE + "/gym/signup");
  await page.fill("#gymName", gym);
  await page.fill("#prefix", prefix);
  await page.fill("#name", "Test Owner");
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.check("input[name=consent]");
  await page.click("button:has-text('Create your gym')");
  await page.waitForURL("**/gym/signup/verify");
  await page.fill("#code", await emailedCode(email));
  await page.click("button:has-text('Verify and create my gym')");
  await page.waitForURL("**/gym/app/settings?welcome=1");
  return { gym, prefix, email, password };
}

/** Only a hash of the emailed code is stored, so the test finds the code by trying all 1,000,000 (about a second). */
export async function emailedCode(email) {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:54329/gym" });
  await c.connect();
  const { rows } = await c.query("select code_hash from signup_otps where email = $1", [email.toLowerCase()]);
  await c.end();
  if (!rows[0]) throw new Error("no pending sign-up for " + email);
  for (let n = 0; n < 1_000_000; n++) {
    const code = String(n).padStart(6, "0");
    if (createHash("sha256").update(`${email.toLowerCase()}:${code}`).digest("hex") === rows[0].code_hash) return code;
  }
  throw new Error("code not found");
}

/** Same as emailedCode, for the code that log in asks for after the password is right. */
export async function loginEmailedCode(email) {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:54329/gym" });
  await c.connect();
  const { rows } = await c.query("select o.code_hash from login_otps o join users u on u.id = o.user_id where u.email = $1", [email.toLowerCase()]);
  await c.end();
  if (!rows[0]) throw new Error("no pending log in for " + email);
  for (let n = 0; n < 1_000_000; n++) {
    const code = String(n).padStart(6, "0");
    if (createHash("sha256").update(`${email.toLowerCase()}:${code}`).digest("hex") === rows[0].code_hash) return code;
  }
  throw new Error("login code not found");
}

/** After the password is accepted, the app asks for the emailed code. */
export async function enterLoginCode(page, email) {
  await page.waitForURL("**/gym/login/verify");
  await page.fill("#code", await loginEmailedCode(email));
  await page.click("main form button:has-text('Log in')");
}

export { assert };

/** Writes a large noisy JPEG (a stand-in for a phone camera photo) and returns its size in bytes. */
export async function makePhoto(browser, path, w = 2400, h = 1800) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(`<canvas id=c width=${w} height=${h}></canvas>`);
  await page.evaluate(({ w, h }) => {
    const ctx = document.getElementById("c").getContext("2d");
    const img = ctx.createImageData(w, h);
    for (let i = 0; i < img.data.length; i += 4) { img.data[i] = Math.random() * 255; img.data[i + 1] = (i / 4 % w) / w * 255; img.data[i + 2] = 120; img.data[i + 3] = 255; }
    ctx.putImageData(img, 0, 0);
  }, { w, h });
  await page.screenshot({ path, type: "jpeg", quality: 92 });
  await page.close();
  const fs = await import("node:fs");
  return fs.statSync(path).size;
}

let phoneSeq = 0;
/** Every member gets a different mobile number unless the test names one, because the app now asks before the same number is added twice. */
const nextPhone = () => `9${String(Date.now() % 1e6).padStart(6, "0")}${String(phoneSeq++ % 1000).padStart(3, "0")}`;

export async function addMember(page, { name, phone = nextPhone(), photo, extra = {}, select = {} }) {
  await page.goto(BASE + "/gym/app/members/new");
  await page.setInputFiles('input[type=file][accept="image/*"]:not([capture])', photo);
  await page.waitForSelector("text=Saved size");
  await page.fill("#name", name);
  await page.fill("#phone", phone);
  for (const [k, v] of Object.entries(extra)) await page.fill(`#${k}`, String(v));
  for (const [k, v] of Object.entries(select)) await page.selectOption(`#${k}`, v);
  await page.click("button:has-text('Add member')");
  await page.waitForURL(/\/gym\/app\/members\/[0-9a-f-]{36}$/);
  return page.url().split("/").pop();
}

/** Opens the payment dialog on a member profile and saves a payment. Returns once the dialog has closed or shown a message. */
export async function pay(page, memberId, { amount, months = 1, method = "cash", expectClose = true }) {
  await page.goto(BASE + "/gym/app/members/" + memberId);
  await page.click("main button:has-text('Record payment')");
  const dlg = page.locator("dialog[open]");
  await dlg.locator("input[name=amount]").fill(String(amount));
  const label = { 1: "Monthly", 3: "Quarterly", 6: "Half-Yearly", 12: "Annual" }[months];
  await dlg.locator(`label:has-text("${label}")`).first().click();
  await dlg.locator(`label:has-text("${{ upi: "UPI", cash: "Cash", manual: "Other" }[method]}")`).first().click();
  await dlg.locator("button:has-text('Save payment')").click();
  if (expectClose) await page.waitForSelector("dialog[open]", { state: "detached" });
}
