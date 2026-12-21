import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const source = path.join(root, "data", "market-catalog.json");
const targetDir = path.join(root, "public", "data");
const target = path.join(targetDir, "market-catalog.json");

await fs.rm(targetDir, { recursive: true, force: true });
await fs.mkdir(targetDir, { recursive: true });
await fs.copyFile(source, target);
const document = JSON.parse(await fs.readFile(source, "utf8"));
await fs.writeFile(
  path.join(targetDir, "snapshot.js"),
  `window.__YIELD_SNAPSHOT__=${JSON.stringify(document).replace(/</g, "\\u003c")};\n`,
);

console.log("Public data synchronized: catalog and offline snapshot.");
