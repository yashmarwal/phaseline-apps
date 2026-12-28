// Loads the main screens like a mid-range Android on 4G: 4x slower CPU, 1.6 Mbps down, 150 ms latency, cold cache.
// Run against a production server: BASE=http://localhost:3300 node tests/e2e/speed.mjs
import fs from "node:fs";
import { launch, newPage, signup, makePhoto, addMember, pay, BASE, PHONE, SHOTS } from "./helpers.mjs";

const browser = await launch();
const photo = `${SHOTS}/big-photo.jpg`;
if (!fs.existsSync(photo)) await makePhoto(browser, photo);
const p = await newPage(browser, PHONE);
await signup(p, { prefix: "SP" });
for (let i = 1; i <= 12; i++) { const id = await addMember(p, { photo, name: `Member Number${i}`, phone: `90000000${String(i).padStart(2, "0")}`, extra: { due_date: "2026-12-01" } }); if (i <= 3) await pay(p, id, { amount: 1500 }); }

const cdp = await p.context().newCDPSession(p);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
const net = { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 };

const pages = ["/gym/app", "/gym/app/members", "/gym/app/payments", "/gym/app/alerts", "/gym/app/trials", "/gym/app/reports", "/gym/app/members/new"];
const rows = [];
for (const path of pages) {
  const c = await browser.newContext({ viewport: PHONE, storageState: await p.context().storageState(), serviceWorkers: "block" });
  const q = await c.newPage();
  const s = await c.newCDPSession(q);
  await s.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await s.send("Network.enable"); await s.send("Network.emulateNetworkConditions", net);
  await q.addInitScript(() => { window.__lcp = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); });
  await q.goto(BASE + path, { waitUntil: "load" });
  await q.waitForTimeout(400);
  const m = await q.evaluate(() => {
    const n = performance.getEntriesByType("navigation")[0];
    const res = performance.getEntriesByType("resource");
    return { ttfb: Math.round(n.responseStart), lcp: Math.round(window.__lcp), load: Math.round(n.loadEventEnd), kb: Math.round((n.transferSize + res.reduce((a, r) => a + r.transferSize, 0)) / 1024), js: Math.round(res.filter((r) => r.name.endsWith(".js")).reduce((a, r) => a + r.transferSize, 0) / 1024) };
  });
  rows.push({ path, ...m });
  await c.close();
}
console.table(rows);
const worst = Math.max(...rows.map((r) => r.lcp));
console.log(`slowest largest-contentful-paint: ${worst} ms`);
await browser.close();
