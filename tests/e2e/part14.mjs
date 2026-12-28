// Phone dock and menu: ask bar, quick-add, Calculator tab, header menu with badges.
// Run: BASE=http://localhost:3300 node --env-file=.env.local --env-file=tests/e2e/test.env tests/e2e/part14.mjs
import pg from "pg";
import { launch, newPage, signup, BASE, PHONE, assert } from "./helpers.mjs";
import { istDate, addDays } from "../../src/lib/fees-logic.ts";

const ok = (n) => console.log("PASS", n);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL }); await db.connect();
const browser = await launch();
const p = await newPage(browser, PHONE);
const acct = await signup(p, { prefix: "DK" });
const gym = (await db.query("select id from gyms where name = $1", [acct.gym])).rows[0].id;
const dock = () => p.locator(".dock nav[aria-label=Main]");
const menuBtn = () => p.locator("header button[aria-label^='Menu']");
const openMenu = async () => { await menuBtn().click(); await p.waitForSelector("dialog.side[open]"); };

await p.goto(BASE + "/gym/app/members");
assert.deepEqual((await dock().locator("> *").allInnerTexts()).map((t) => t.trim()), ["Overview", "Members", "Payments", "Calculator"]);
assert.equal(await dock().locator("a[aria-current=page]").innerText(), "Members");
assert.equal(await menuBtn().getAttribute("aria-label"), "Menu", "no badge when nothing is waiting");
assert.equal(await p.locator("nav[aria-label=Main] a[href$='/more']").count(), 0, "More is gone from the dock");
ok("dock: Overview, Members, Payments, Calculator; current screen marked; menu button quiet");

// the ask bar and the quick-add button sit above the tabs
{ const bar = p.locator(".dock a:has-text('Ask Spotter AI about your gym')"); const plus = p.locator("button[aria-label='Quick add']");
  const bb = await bar.boundingBox(), pb = await plus.boundingBox(), tb = await dock().boundingBox();
  assert.ok(bb.y + bb.height <= tb.y + 1 && pb.y + pb.height <= tb.y + 1, "bar and button are above the tabs");
  assert.ok(pb.x > bb.x + bb.width - 1, "button sits to the right of the bar");
  assert.ok(Math.abs(pb.width - pb.height) < 1 && pb.height >= 44, "quick-add is a square 44px+ target"); }
ok("ask bar and quick-add above the tabs");

await p.locator("nav[aria-label=Main] button:has-text('Calculator')").click();
await p.waitForSelector("dialog[aria-labelledby=calc-title][open]");
await p.click("dialog[aria-labelledby=calc-title] button:text-is('7')"); await p.click("dialog[aria-labelledby=calc-title] button:text-is('×')"); await p.click("dialog[aria-labelledby=calc-title] button:text-is('6')"); await p.click("dialog[aria-labelledby=calc-title] button:text-is('=')");
assert.equal((await p.locator("dialog[aria-labelledby=calc-title] output").innerText()).trim(), "42");
await p.click("dialog[aria-labelledby=calc-title] button[aria-label='Close']");
await p.waitForFunction(() => !document.querySelector("dialog[aria-labelledby=calc-title]").open);
assert.equal(await p.locator("header button[aria-label='Calculator']").isVisible(), false, "no second calculator button in the phone header");
ok("Calculator tab opens the calculator");

await p.locator(".dock a:has-text('Ask Spotter AI about your gym')").click();
await p.waitForURL("**/gym/app/ask**");
assert.equal(await p.evaluate(() => document.activeElement?.getAttribute("name")), "q", "question box is focused");
assert.equal(await p.locator(".dock a:has-text('Ask Spotter AI about your gym')").count(), 0, "the page has its own box, so the bar steps aside");
ok("ask bar opens Spotter AI with the cursor ready");

await db.query("insert into trials (gym_id, name, phone, shift) values ($1, 'Lead One', '9822200001', 'morning'), ($1, 'Lead Two', '9822200002', 'evening')", [gym]);
await db.query(`insert into members (gym_id, number, name, phone, due_date, status, photo) values ($1, 'DK-1', 'Owes Ollie', '9822200003', $2, 'active', decode('52494646','hex'))`, [gym, addDays(istDate(), -3)]);
await p.goto(BASE + "/gym/app/members");
assert.equal(await menuBtn().getAttribute("aria-label"), "Menu, 2 new trial requests");
await openMenu();
assert.match(await p.locator("dialog.side").innerText(), /Trials\s*2 new/);
assert.match(await p.locator("dialog.side").innerText(), /Alerts\s*Overdue fees/);
assert.equal(await p.locator("dialog.side a:has-text('Overview'), dialog.side a:has-text('Members')").count(), 0, "dock screens are not repeated in the menu");
await p.locator("dialog.side a:has-text('Trials')").click();
await p.waitForURL("**/gym/app/trials");
assert.equal(await p.evaluate(() => document.querySelector("dialog.side").open), false, "menu closes when you pick a screen");
await db.query("update trials set status = 'converted' where gym_id = $1", [gym]); await p.goto(BASE + "/gym/app/members");
assert.equal(await menuBtn().getAttribute("aria-label"), "Menu, a fee is overdue", "with no new trials, a dot for the overdue fee");
ok("menu button carries the new-trial count or the overdue dot; menu closes on pick");

await openMenu(); await p.click("dialog.side button[aria-label='Close menu']");
await p.waitForFunction(() => !document.querySelector("dialog.side").open);
ok("menu closes with the X");

await p.click("button[aria-label='Quick add']");
const sheet = p.locator("dialog[aria-labelledby=quick-title]");
await sheet.waitFor({ state: "visible" });
assert.deepEqual((await sheet.locator("li a span.font-medium, li a .font-medium").allInnerTexts()).map((t) => t.trim()), ["Record payment", "Add member", "Add expense"]);
await sheet.locator("a:has-text('Record payment')").click();
await p.waitForURL("**/gym/app/payments**");
await p.waitForSelector("dialog[aria-labelledby=pick-title][open]");
await p.fill("dialog[aria-labelledby=pick-title] input[type=search]", "Owes");
await p.waitForSelector("dialog[aria-labelledby=pick-title] li:has-text('Owes Ollie')");
ok("Quick add > Record payment opens the member finder, ready to type");
await p.keyboard.press("Escape"); await p.reload();
assert.equal(await p.evaluate(() => document.querySelector("dialog[aria-labelledby=pick-title]").open), false);
ok("reloading does not reopen it");

await p.click("button[aria-label='Quick add']"); await p.locator("dialog[aria-labelledby=quick-title] a:has-text('Add member')").click();
await p.waitForURL("**/gym/app/members/new");
assert.equal(await p.locator("a[aria-label='Add member']").count(), 0);
ok("Quick add > Add member");

const d = await newPage(browser, { width: 1280, height: 800 }); await d.context().addCookies(await p.context().cookies());
await d.goto(BASE + "/gym/app");
assert.equal(await d.locator(".dock").isVisible(), false);
assert.equal(await d.locator("header button[aria-label^='Menu']").isVisible(), false, "no menu button on desktop, the sidebar does that job");
assert.equal(await d.locator("header button[aria-label='Calculator']").isVisible(), true, "desktop keeps the header calculator");
ok("desktop: no dock, no menu button, header calculator stays");
console.log("part14 all passed"); await db.end(); await browser.close();
