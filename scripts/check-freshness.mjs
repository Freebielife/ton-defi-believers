import fs from "node:fs/promises";
import { assertFreshCatalog } from "../collector/yield-engine.mjs";
const file = process.argv[2] || "public/data/market-catalog.json";
const document = JSON.parse(await fs.readFile(file, "utf8"));
console.log("Catalog freshness:", assertFreshCatalog(document));
