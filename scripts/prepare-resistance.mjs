import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd(),
  source = path.join(root, "public"),
  target = path.join(root, "RESISTANCE_UPLOAD");
const read = (relative) => fs.readFile(path.join(source, relative), "utf8");
const assets = {};
async function embed(directory) {
  for (const entry of await fs.readdir(path.join(source, directory), {
    withFileTypes: true,
  })) {
    const relative = path.posix.join(directory, entry.name);
    if (entry.isDirectory()) await embed(relative);
    else {
      const mime = {
        ".png": "image/png",
        ".svg": "image/svg+xml",
        ".webp": "image/webp",
      }[path.extname(entry.name)];
      if (!mime) throw new Error(`Unsupported local image: ${relative}`);
      assets[`./${relative}`] =
        `data:${mime};base64,${(await fs.readFile(path.join(source, relative))).toString("base64")}`;
    }
  }
}
await embed("assets");
let html = await read("index.html");
html = html.replace(
  /<link\b[^>]*href="\.\/styles\.css"[^>]*>/g,
  `<style>${await read("styles.css")}</style>`,
);
html = html.replace(/<script\b[^>]*src="[^\"]+"[^>]*>\s*<\/script>/g, "");
for (const [relative, data] of Object.entries(assets))
  html = html.split(relative).join(data);
html = html.replace(
  "</body>",
  `<script>${await read("data/snapshot.js")}\nwindow.__YIELD_FEED_URLS__=${JSON.stringify([
    "https://freebielife.github.io/ton-defi-believers/data/market-catalog.json",
    "https://raw.githubusercontent.com/Freebielife/ton-defi-believers/main/public/data/market-catalog.json",
  ])};\nwindow.__TON_ASSETS__=${JSON.stringify(assets)};\n${await read("app.js")}</script></body>`,
);
await fs.rm(target, { recursive: true, force: true });
await fs.mkdir(path.join(target, "data"), { recursive: true });
html = html.replace(/[\t ]+$/gm, "");
await fs.writeFile(path.join(target, "index.html"), html);
await fs.copyFile(
  path.join(source, "data/market-catalog.json"),
  path.join(target, "data/market-catalog.json"),
);
await fs.mkdir(path.join(root, "dist"), { recursive: true });
await fs.writeFile(path.join(root, "dist/TON-DeFi-Believers-v3.html"), html);
console.log(
  "Resistance package: standalone index.html + same-origin refresh JSON.",
);
