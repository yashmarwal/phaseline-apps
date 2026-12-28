// Landing page at /gym (the shared landing template with Spotter OS's copy): opens without login, shows the real price, has one h1, no sideways scroll on a phone,
// every image has alt text and loads, names no vendor, uses no em dash, and sends logged-in owners to the app.
// Run: BASE=http://localhost:3300 node --env-file=.env.local --env-file=tests/e2e/test.env tests/e2e/part18.mjs
import { launch, newPage, signup, BASE, PHONE, DESK, assert } from "./helpers.mjs";
import { GYM_PRICE_LABEL } from "../../src/lib/pricing.ts";

const ok = (n) => console.log("PASS", n);
const VENDORS = /anthropic|claude|haiku|razorpay|resend|supabase|vercel|postgres|next\.?js|vapid|web-?push|openai|chatgpt|gemini/i;
const browser = await launch();

for (const [name, vp] of [["phone", PHONE], ["desktop", DESK]]) {
  const p = await newPage(browser, vp);
  const r = await p.goto(BASE + "/gym", { waitUntil: "networkidle" });
  assert.equal(r.status(), 200);
  assert.equal(await p.locator("h1").count(), 1, "one h1");
  assert.match(await p.title(), /Spotter OS/, "title names the product");
  const text = await p.locator("body").innerText();
  assert.ok(text.includes(GYM_PRICE_LABEL), `price ${GYM_PRICE_LABEL} shown`);
  assert.doesNotMatch(text, VENDORS, `vendor named: ${text.match(VENDORS)?.[0]}`);
  assert.ok(!/[—–]/.test(text), "no em or en dash");
  const [sw, iw] = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert.equal(sw, iw, `${name}: no sideways scroll (${sw} vs ${iw})`);
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } });
  await p.waitForTimeout(400);
  const imgs = await p.locator("img").evaluateAll((l) => l.filter((i) => i.offsetParent).map((i) => ({ alt: i.alt, ok: i.complete && i.naturalWidth > 0 })));
  assert.ok(imgs.length >= 4, "the product screenshots are visible");
  for (const i of imgs) assert.ok(i.alt.length > 20 && i.ok, `image alt/load: ${JSON.stringify(i)}`);
  for (const href of ["/gym/signup", "/gym/login", "/gym/refunds", "/gym/privacy", "/gym/terms", "/gym/contact"]) {
    assert.ok((await p.locator(`a[href='${href}']`).count()) >= 1, `${name}: link ${href}`);
  }
  const film = await p.locator("#walkthrough video").evaluate((v) => ({ poster: v.poster, src: v.querySelector("source")?.src, controls: v.controls }));
  assert.ok(!film.controls && film.poster && film.src, "film shows its poster with no browser controls before play");
  for (const u of [film.poster, film.src]) assert.equal((await p.request.get(u)).status(), 200, `film file loads: ${u}`);
  await p.locator("#walkthrough video").scrollIntoViewIfNeeded();
  await p.waitForTimeout(900); // let the reveal-on-scroll settle
  const [vb, bb] = await p.evaluate(() => ["video", ".lp-play"].map((q) => { const r = document.querySelector("#walkthrough " + q).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }));
  assert.ok(Math.abs(bb.x + bb.width / 2 - (vb.x + vb.width / 2)) < 3 && Math.abs(bb.y + bb.height / 2 - (vb.y + vb.height / 2)) < 3, `play button is centred on the video: ${JSON.stringify([vb, bb])}`);
  await p.locator("#walkthrough .lp-play").click();
  await p.waitForFunction(() => { const v = document.querySelector("#walkthrough video"); return v && !v.paused && v.controls && v.readyState > 2 && v.currentTime > 0; }, null, { timeout: 15000 });
  assert.equal(await p.locator("#walkthrough .lp-play").count(), 0, "play button goes away while playing");
  await p.locator("#walkthrough video").evaluate((v) => v.pause());
  await p.locator("#walkthrough details summary").click();
  assert.ok(await p.locator("#walkthrough details").evaluate((d) => d.open), "transcript opens");
  assert.equal(p.errors.length, 0, p.errors.join("\n"));
  ok(`${name}: landing page content, price, images, links, no vendor names or dashes, no sideways scroll`);
}

// FAQ opens with the keyboard
const f = await newPage(browser, PHONE);
await f.goto(BASE + "/gym");
await f.locator("summary").first().focus();
await f.keyboard.press("Enter");
assert.equal(await f.locator("details").first().evaluate((d) => d.open), true);
ok("FAQ opens from the keyboard");

// the call to action goes to sign-up; a logged-in owner is sent into the app
await f.click(".lp-hero a[data-cta]");
await f.waitForURL("**/gym/signup");
const o = await newPage(browser, PHONE);
await signup(o);
await o.goto(BASE + "/gym");
await o.waitForURL("**/gym/app**");
ok("Create your gym opens sign-up; logged-in owners are redirected to the app");

await browser.close();
