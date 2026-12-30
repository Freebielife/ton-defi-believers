import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  COFFEE_URL,
  PALETTE_URL,
  HISTORY_URL,
  settings,
} from "./yield-config.mjs";
import {
  normalizeCoffee,
  applyPalette,
  retainMissing,
  updateHistory,
  validateCatalog,
  catalogHealth,
  assertFreshCatalog,
} from "./yield-engine.mjs";
import { refreshSuspensions, applyAvailability } from "./suspensions.mjs";
import { writeJsonAtomic } from "./lib/utils.mjs";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let lastRequest = 0;
export async function requestJson(url, fetcher = fetch) {
  const interval = 1200 - (Date.now() - lastRequest);
  if (interval > 0) await wait(interval);
  lastRequest = Date.now();
  const headers = {
    accept: "application/json",
    "user-agent": "TON-DeFi-Believers/3.0",
  };
  if (
    new URL(url).hostname === "backend.swap.coffee" &&
    process.env.SWAP_COFFEE_API_KEY
  )
    headers["X-API-Key"] = process.env.SWAP_COFFEE_API_KEY;
  const response = await fetcher(url, {
    headers,
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

export async function fetchCoffee(request = requestJson, options = settings) {
  const pools = new Map();
  let expected = 0,
    pages = 0;
  for (let page = 1; page <= options.maxPages; page++) {
    const url = new URL(COFFEE_URL);
    Object.entries({
      blockchains: "ton",
      trusted: true,
      order: "tvl",
      descending_order: true,
      size: options.pageSize,
      page,
    }).forEach(([k, v]) => url.searchParams.set(k, String(v)));
    const payload = await request(url.toString());
    if (
      !Array.isArray(payload) ||
      payload.length !== 1 ||
      !Array.isArray(payload[0]?.pools) ||
      !Number.isInteger(payload[0].total_count) ||
      payload[0].total_count < 0
    )
      throw new Error("Invalid Swap.coffee page");
    const group = payload[0];
    expected = Math.max(expected, group.total_count);
    pages++;
    const before = pools.size;
    for (const item of group.pools)
      pools.set(`${item.protocol}:${item.address}`, item);
    if (pools.size >= expected)
      return { pools: [...pools.values()], pages, expected, complete: true };
    if (pools.size === before || group.pools.length < options.pageSize)
      throw new Error(
        `Incomplete Swap.coffee pagination (${pools.size}/${expected})`,
      );
  }
  throw new Error(`Swap.coffee page limit reached (${pools.size}/${expected})`);
}

async function readOptional(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw error;
  }
}

export async function build(root = process.cwd(), request = requestJson) {
  const file = path.join(root, "data/market-catalog.json");
  const previous = await readOptional(file, null);
  const savedHistory = await readOptional(
    path.join(root, "data/yield-history.json"),
    {},
  );
  const suspensionFile = path.join(root, "data/dedust-suspensions.json");
  const previousSuspensions = await readOptional(suspensionFile, null);
  const startedAt = new Date().toISOString();
  const health = {},
    reports = {};
  let coffee = [],
    palette = null,
    remoteHistory = [],
    statuses = {};
  try {
    const result = await fetchCoffee(request);
    const at = new Date().toISOString();
    coffee = result.pools.map((p) => normalizeCoffee(p, at)).filter(Boolean);
    if (!coffee.length) throw new Error("No usable Swap.coffee products");
    health.coffee = "ok";
    reports.coffee = {
      status: "ok",
      received: result.pools.length,
      eligible: coffee.length,
      pages: result.pages,
      complete: result.complete,
      fetchedAt: at,
    };
  } catch (error) {
    health.coffee = "error";
    reports.coffee = { status: "error", message: error.message };
  }
  // Keep previous mapped base rows available if only the market index failed.
  const base = retainMissing(coffee, previous, {
    coffee: health.coffee,
    palette: "error",
  });
  try {
    palette = await request(PALETTE_URL);
    // Validate the snapshot before fetching optional components.
    applyPalette(base, palette, new Date().toISOString());
    health.palette = "ok";
  } catch (error) {
    health.palette = "error";
    reports.palette = { status: "error", message: error.message };
    palette = null;
  }
  if (palette) {
    try {
      const data = await request(HISTORY_URL);
      if (!Array.isArray(data?.history))
        throw new Error("Invalid history response");
      remoteHistory = data.history;
      reports.history = { status: "ok", received: remoteHistory.length };
    } catch (error) {
      reports.history = { status: "error", message: error.message };
    }
    for (const key of ["giftcredit_pool_gram", "giftcredit_pool_usdt"]) {
      try {
        const url = `https://palette.finance/api/public/giftcredit/pool-status?sourceKey=${key}`;
        const status = await request(url);
        if (
          status.sourceKey !== key ||
          typeof status.halted !== "boolean" ||
          typeof status.supplyEnabled !== "boolean"
        )
          throw new Error("Invalid capacity response");
        statuses[key] = {
          halted: status.halted,
          supplyEnabled: status.supplyEnabled,
          remainingSupplyNano: status.remainingSupplyNano ?? null,
          fetchedAt: new Date().toISOString(),
          url,
        };
      } catch (error) {
        statuses[key] = { unknown: true };
        reports[key] = { status: "error", message: error.message };
      }
    }
  }
  const now = new Date().toISOString();
  let rows = coffee;
  if (palette) {
    // If Coffee failed, Palette may refresh previously identified LST contracts.
    const eligibleBase =
      health.coffee === "ok"
        ? coffee
        : base.filter((row) => !row.id.startsWith("ton:palette:"));
    const applied = applyPalette(
      eligibleBase,
      palette,
      now,
      remoteHistory,
      statuses,
    );
    rows = applied.opportunities;
    reports.palette = {
      status: "ok",
      observedAt: palette.fetchedAt,
      skipped: applied.skipped,
    };
  }
  rows = retainMissing(rows, previous, health);
  const suspensions = await refreshSuspensions(previousSuspensions, request, () => new Date().toISOString());
  await writeJsonAtomic(suspensionFile, suspensions);
  reports.suspensions = {
    status: Object.values(suspensions.lists).every(list => list.status === 'ok') ? 'ok' : 'degraded',
    lists: Object.fromEntries(Object.entries(suspensions.lists).map(([key, list]) =>
      [key, { status: list.status, count: list.addresses.length, retainedRestrictions: list.restricted.length,
        observedAt: list.fetchedAt || null, checkedAt: list.checkedAt, message: list.message || null }])),
  };
  rows = applyAvailability(rows, suspensions, previous);
  const history = updateHistory(rows, savedHistory, now);
  rows.sort((a, b) => b.tvlUsd - a.tvlUsd || a.id.localeCompare(b.id));
  const catalog = {
    schemaVersion: "3.0",
    generatedAt: now,
    startedAt,
    settings,
    sources: reports,
    coverage: {
      coffee: health.coffee,
      palette: health.palette,
      allTonDefi: false,
      note: "Configured Palette products and supported trusted Swap.coffee products. TVL is not summed across strategies.",
    },
    opportunities: rows,
  };
  const summary = catalogHealth(catalog, now);
  const status = !summary.fresh ? "error" :
    (Object.values(reports).every((report) => report.status === "ok") && !summary.stale ? "ok" : "degraded");
  await writeJsonAtomic(path.join(root, "data/health.json"), {
    schemaVersion: "3.0", generatedAt: now, status, summary, sources: reports,
  });
  validateCatalog(catalog);
  await writeJsonAtomic(path.join(root, "data/yield-history.json"), history);
  await writeJsonAtomic(path.join(root, "data/yield-report.json"), {
    startedAt,
    finishedAt: now,
    sources: reports,
    count: rows.length,
  });
  await writeJsonAtomic(file, catalog);
  console.log(
    JSON.stringify({ count: rows.length, sources: reports }, null, 2),
  );
  // Retain a usable snapshot but fail CI when neither provider is reachable.
  if (health.coffee === "error" && health.palette === "error")
    throw new Error("Both sources failed; previous dated snapshot retained");
  assertFreshCatalog(catalog, now);
  return catalog;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await build();
