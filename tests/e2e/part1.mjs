import fs from "node:fs";
import { launch, newPage, signup, makePhoto, addMember, BASE, PHONE, DESK, SHOTS, assert } from "./helpers.mjs";

fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch();
const ok = (n) => console.log("PASS", n);
const photoPath = `${SHOTS}/big-photo.jpg`;
const bytes = await makePhoto(browser, photoPath);
console.log(`fixture photo is ${Math.round(bytes / 1024)} KB`);
assert.ok(bytes > 500 * 1024);

const p = await newPage(browser, PHONE);
await signup(p, { prefix: "IT" });

// compress on the device before upload
await p.goto(BASE + "/gym/app/members/new");
await p.setInputFiles('input[type=file][accept="image/*"]:not([capture])', photoPath);
await p.waitForSelector("text=Saved size");
const kb = Number((await p.textContent("text=Saved size")).match(/(\d+) KB/)[1]);
assert.ok(kb < 120, `compressed photo is ${kb} KB`);
ok(`photo compressed in the browser from ${Math.round(bytes / 1024)} KB to ${kb} KB`);

// a text file renamed .jpg is refused on the device
fs.writeFileSync(`${SHOTS}/fake.jpg`, "not a picture");
await p.setInputFiles('input[type=file][accept="image/*"]:not([capture])', `${SHOTS}/fake.jpg`);
await p.waitForSelector("text=could not be read as a picture");
ok("a fake picture file is refused");

// photo is required, in the browser and on the server
await p.goto(BASE + "/gym/app/members/new");
await p.fill("#name", "No Photo");
await p.fill("#phone", "9876543210");
assert.equal(await p.evaluate(() => document.querySelector("main form").checkValidity()), true, "no hidden browser check that blocks the button silently; the server explains instead");
await p.click("button:has-text('Add member')");
await p.waitForSelector("form [role=alert]:has-text('Add the member')");
ok("member cannot be saved without a photo (browser and server)");

// create two members, numbers count up
const id1 = await addMember(p, { photo: photoPath, name: "Asha Verma", phone: "+91 98765 43210" });
assert.match(await p.textContent("main"), /IT-1001/);
assert.match(await p.textContent("main"), /9876543210/);
await addMember(p, { photo: photoPath, name: "Ravi Kumar", phone: "9123456780", extra: { due_date: "2026-12-01" } });
ok("first member got IT-1001, phone normalised");

await p.goto(BASE + "/gym/app/members");
const text = await p.textContent("main");
assert.match(text, /Asha Verma/);
assert.match(text, /IT-1002/);
ok("second member got IT-1002");

// bad phone rejected
await p.goto(BASE + "/gym/app/members/new");
await p.setInputFiles('input[type=file][accept="image/*"]:not([capture])', photoPath);
await p.waitForSelector("text=Saved size");
await p.fill("#name", "Bad Phone"); await p.fill("#phone", "12345");
await p.click("button:has-text('Add member')");
await p.waitForSelector("form [role=alert]:has-text('10 digit')");
ok("short phone number rejected");

// search
await p.goto(BASE + "/gym/app/members");
for (const [term, expect, not] of [["ravi", "Ravi Kumar", "Asha"], ["1001", "Asha Verma", "Ravi"], ["91234", "Ravi Kumar", "Asha"], ["zzzz", "No members match", "Asha"]]) {
  await p.fill("main input[type=search]", term);
  await p.waitForFunction(([e, n]) => document.querySelector("main").innerText.includes(e) && !document.querySelector("main").innerText.includes(n), [expect, not]);
}
ok("search by name, number, phone and empty result");

// filters: nobody has paid yet, so both are Unpaid; Ravi has a past due date
await p.goto(BASE + "/gym/app/members?filter=unpaid");
assert.match(await p.textContent("main"), /Asha Verma/);
await p.goto(BASE + "/gym/app/members?filter=left");
assert.match(await p.textContent("main"), /No members match/);
ok("filters work");

// edit: pause, and duplicate number refused
await p.goto(`${BASE}/gym/app/members/${id1}/edit`);
await p.selectOption("#status", "paused");
await p.fill("#name", "Asha V Verma");
await p.click("button:has-text('Save changes')");
await p.waitForURL(`**/members/${id1}`);
assert.match(await p.textContent("main"), /Asha V Verma/);
assert.match(await p.textContent("main"), /paused/i);
await p.goto(`${BASE}/gym/app/members/${id1}/edit`);
await p.fill("#number", "IT-1002");
await p.click("button:has-text('Save changes')");
await p.waitForSelector("form [role=alert]:has-text('already belongs')");
ok("edit and pause work, duplicate number refused");

// profile quick action
await p.goto(`${BASE}/gym/app/members/${id1}`);
await p.click("button:has-text('Mark active')");
await p.waitForFunction(() => !/paused/i.test(document.querySelector("main section").innerText));
ok("quick status button works");

// layouts
await p.goto(BASE + "/gym/app/members");
assert.equal(await p.locator("table").isVisible(), false);
await p.screenshot({ path: `${SHOTS}/p1-members-phone.png` });
await p.goto(`${BASE}/gym/app/members/${id1}`);
await p.screenshot({ path: `${SHOTS}/p1-profile-phone.png` });
const d = await newPage(browser, DESK, { storageState: await p.context().storageState() });
await d.goto(BASE + "/gym/app/members");
assert.ok(await d.locator("table").isVisible());
await d.screenshot({ path: `${SHOTS}/p1-members-desktop.png` });
ok("phone shows cards, desktop shows a table");

// the saved photo really is small and served
const res = await d.request.get(`${BASE}/gym/app/photo/${id1}`);
assert.equal(res.status(), 200);
assert.ok((await res.body()).length < 120 * 1024);
ok(`photo served privately (${Math.round((await res.body()).length / 1024)} KB)`);

// isolation: another gym cannot see this gym's member or photo
const other = await newPage(browser, DESK);
await signup(other, { prefix: "ZZ" });
for (const path of [`/gym/app/photo/${id1}`, `/gym/app/members/${id1}`, `/gym/app/members/${id1}/edit`]) {
  const r = await other.request.get(BASE + path);
  assert.equal(r.status(), 404, `${path} -> ${r.status()}`);
}
await other.goto(BASE + "/gym/app/members");
assert.doesNotMatch(await other.textContent("main"), /Asha|Ravi/);
const anon = await browser.newContext().then((c) => c.request.get(`${BASE}/gym/app/photo/${id1}`));
assert.equal(anon.status(), 404);
ok("other gyms and signed-out visitors cannot read members or photos");
// the other gym starts its own numbering
await addMember(other, { name: "Zed One", photo: photoPath });
assert.match(await other.textContent("main"), /ZZ-1001/);
ok("each gym has its own number sequence");

for (const pg of [p, d, other]) assert.deepEqual(pg.errors.filter((e) => !/404|caret-color/.test(e)), [], pg.errors.join(" | "));
ok("no console errors");
await browser.close();
