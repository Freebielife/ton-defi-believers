import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { validateCatalog } from "../collector/yield-engine.mjs";
const root = process.cwd();
const read = (p) => fs.readFile(path.join(root, p));
const document = JSON.parse(await read("public/data/market-catalog.json"));
validateCatalog(document);
assert.deepEqual(await read("data/market-catalog.json"),
  await read("public/data/market-catalog.json"), "Published catalog differs from collector output");
const required = [
  "index.html",
  "app.js",
  "styles.css",
  "assets/brand/favicon.png",
  "assets/brand/ton-defi-believers.png",
  "data/market-catalog.json",
  "data/snapshot.js",
];
for (const file of required) await read(`public/${file}`);
const standalone = String(await read("RESISTANCE_UPLOAD/index.html"));
assert(
  !/<(?:script|link|img)[^>]+(?:src|href)=["']\.\//i.test(standalone),
  "Unbundled standalone dependency",
);
assert(
  standalone.includes("window.__TON_ASSETS__="),
  "Missing embedded images",
);
assert.deepEqual(
  await read("public/data/market-catalog.json"),
  await read("RESISTANCE_UPLOAD/data/market-catalog.json"),
);
const html = String(await read("public/index.html"));
const js = String(await read("public/app.js"));
assert(standalone.includes(js.replace(/[\t ]+$/gm, "")), "Standalone script differs from current frontend");
assert(
  !/<(?:script|link)[^>]+(?:src|href)=["']https?:/i.test(html),
  "Runtime CDN dependency",
);
assert(
  !/raw\.githubusercontent|freebielife\.github\.io|ton_yields_daily/.test(js),
  "External runtime data dependency",
);
assert(standalone.includes("window.__YIELD_FEED_URLS__="), "Missing TON live feed configuration");
assert(!html.includes("window.__YIELD_FEED_URLS__="), "Branch preview opted into production feed");
const embedded = String(await read("public/data/snapshot.js"));
assert(embedded.startsWith("window.__YIELD_SNAPSHOT__="));
assert(standalone.includes(embedded), "Standalone snapshot differs");
assert.deepEqual(
  JSON.parse(embedded.slice(26).trim().replace(/;$/, "")),
  document,
);
const pkg = JSON.parse(await read("package.json"));
assert(
  !Object.values(pkg.scripts).some((s) =>
    /market:import|import-ton-yields-daily/.test(s),
  ),
  "Legacy importer is still active",
);
const source = String(await read("collector/build-yields.mjs"));
assert(!/t\.me\/s\//.test(source), "Telegram HTML parsing in collector");
async function files(dir) {
  const rows = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    rows.push(...(e.isDirectory() ? await files(p) : [p]));
  }
  return rows;
}
let bytes = 0;
const list = await files("RESISTANCE_UPLOAD");
for (const file of list) bytes += (await fs.stat(file)).size;
assert(list.length <= 25, "Too many Resistance files");
assert(bytes < 2500000, `Resistance package too large: ${bytes}`);
for (const item of document.opportunities) {
  if (item.logo) await fs.access(`public/assets/protocols/${item.logo}.svg`);
  if (item.flag) await fs.access(`public/assets/flags/${item.flag}.webp`);
  assert(
    item.yield.average7d === null || Number.isFinite(item.yield.average7d),
  );
}
console.log(
  `Release check OK: ${document.opportunities.length} products, ${list.length} local files, ${bytes} bytes.`,
);
