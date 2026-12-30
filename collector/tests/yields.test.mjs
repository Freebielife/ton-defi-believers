import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  normalizeCoffee,
  number,
  applyPalette,
  retainMissing,
  updateHistory,
  validateCatalog,
  addressKey,
  catalogHealth,
  assertFreshCatalog,
} from "../yield-engine.mjs";
import { fetchCoffee, build } from "../build-yields.mjs";
import { paletteMappings } from "../yield-config.mjs";
const now = "2026-12-21T16:00:00.000Z";
const mapping = paletteMappings[0];
const pool = (patch = {}) => ({
  address: mapping.address,
  protocol: "tonstakers",
  is_trusted: true,
  tokens: [
    {
      address: { blockchain: "ton", address: "native" },
      metadata: { symbol: "GRAM", verification: "whitelisted" },
    },
    {
      address: { blockchain: "ton", address: "receipt" },
      metadata: { symbol: "tsTON", verification: "whitelisted" },
    },
  ],
  pool_statistics: { apr: 0.35, tvl_usd: 12000, lp_apr: 0, boost_apr: 0 },
  ...patch,
});
const palette = (rows = []) => ({
  ton: rows,
  usdt: [],
  tokens: [],
  fetchedAt: now,
});
const row = (patch = {}) => normalizeCoffee(pool(patch), now);

test("finite numbers preserve zero, negative and sub-percent rates", () => {
  for (const value of [null, undefined, "", false, "NaN", "Infinity"])
    assert.equal(number(value), null);
  assert.equal(number("0.35"), 0.35);
  assert.equal(number(-2), -2);
  assert.equal(row().yield.value, 0.35);
  assert.equal(row().yield.metric, "apr");
  assert.equal(row().yield.average7d, null);
});
test("reject untrusted, wrong-network, blacklisted, dust, invalid metrics", () => {
  assert.equal(row({ is_trusted: false }), null);
  assert.equal(row({ pool_statistics: { apr: null, tvl_usd: 2000 } }), null);
  assert.equal(row({ pool_statistics: { apr: 2, tvl_usd: 999 } }), null);
  assert.equal(
    row({
      tokens: [
        {
          address: { blockchain: "tac", address: "native" },
          metadata: { symbol: "GRAM" },
        },
      ],
    }),
    null,
  );
  assert.equal(
    row({
      tokens: [
        {
          address: { blockchain: "ton", address: "native" },
          metadata: { symbol: "GRAM", verification: "blacklisted" },
        },
      ],
    }),
    null,
  );
});
test("same ticker in different contracts is not deduplicated", () => {
  const first = row(),
    second = row({ address: "other-contract" });
  assert.notEqual(first.id, second.id);
  assert.notEqual(addressKey("master:native"), addressKey("master:jetton"));
});
test("friendly address forms identify the same contract", () => {
  const bytes = Buffer.from(mapping.address, "base64url");
  bytes[0] = 0x51;
  assert.equal(
    addressKey(bytes.toString("base64url")),
    addressKey(mapping.address),
  );
});
test("Palette mapping joins one exact contract, keeps APR, missing average stays null", () => {
  const sameTicker = row({ address: "wrong-contract" });
  const r = applyPalette(
    [row(), sameTicker],
    palette([
      {
        source: mapping.label,
        apr: 0.5,
        tvlUsd: 13000,
        avgApr7d: null,
        avgApr30d: null,
      },
    ]),
    now,
  );
  assert.equal(r.opportunities.length, 2);
  assert.equal(r.opportunities[0].yield.value, 0.5);
  assert.equal(r.opportunities[0].yield.average7d, null);
  assert.equal(r.opportunities[0].alternatives[0].value, 0.35);
  assert.equal(r.opportunities[0].source.independentVerification, false);
  assert.equal(r.opportunities[1].yield.value, 0.35);
});
test("unmapped Palette products never silently become matched tokens", () => {
  const result = applyPalette(
    [row()],
    palette([{ source: "Fake tsTON", apr: 50, tvlUsd: 15000 }]),
    now,
  );
  assert.equal(result.opportunities.length, 1);
  assert.deepEqual(result.skipped, ["Fake tsTON"]);
});
test("stale Palette must not replace a fresh usable market response", () => {
  const payload = palette([{ source: mapping.label, apr: 50, tvlUsd: 15000 }]);
  payload.fetchedAt = "2026-12-20T16:00:00Z";
  const result = applyPalette([row()], payload, now);
  assert.equal(result.opportunities[0].yield.value, 0.35);
  assert.equal(result.opportunities[0].source.provider, "Swap.coffee");
});
test("reject absent/future Palette snapshot times", () => {
  assert.throws(() => applyPalette([], { ...palette(), fetchedAt: null }, now));
  assert.throws(() =>
    applyPalette([], { ...palette(), fetchedAt: "2027-01-01" }, now),
  );
});
test("Palette-only source keeps stable product key without inventing address", () => {
  const r = applyPalette(
    [],
    palette([
      { source: "EVAA Main Pool USDT", apr: 4, tvlUsd: 12000, avgApr7d: 3 },
    ]),
    now,
  );
  assert.equal(r.opportunities[0].address, null);
  assert.equal(r.opportunities[0].source.key, "evaa_main_pool_usdt");
  assert.equal(r.opportunities[0].links.exactPool, false);
});
test("retain failed values and archive disappeared products on complete responses", () => {
  const previous = { schemaVersion: "3.0", opportunities: [row()] };
  const retained = retainMissing([], previous, {
    coffee: "error",
    palette: "ok",
  });
  assert.equal(retained[0].source.fetchedAt, now);
  assert.equal(retained[0].sourceError, true);
  const archived = retainMissing([], previous, { coffee: "ok", palette: "ok" })[0];
  assert.equal(archived.archived, true);
  assert.equal(archived.source.fetchedAt, now);
  assert.equal(archived.tvlUsd, previous.opportunities[0].tvlUsd);
  assert.equal(
    retainMissing([], previous, { coffee: "ok", palette: "ok" }).length,
    1,
  );
  assert.equal(
    retainMissing(
      [],
      { schemaVersion: "2.0", opportunities: [row()] },
      { coffee: "error", palette: "error" },
    ).length,
    0,
  );
});
test("history requires seven actual preceding days and does not mix providers", () => {
  const item = row(),
    days = Array.from({ length: 7 }, (_, i) => ({
      date: new Date(Date.parse(now) - (i + 1) * 86400000)
        .toISOString()
        .slice(0, 10),
      value: i,
      metric: "apr",
      provider: "Swap.coffee",
    }));
  updateHistory([item], { [item.id]: days }, now);
  assert.equal(item.yield.average7d, 3);
  assert.equal(item.history.length, 8);
  const missing = row();
  updateHistory([missing], { [missing.id]: days.slice(1) }, now);
  assert.equal(missing.yield.average7d, null);
  const different = row();
  updateHistory(
    [different],
    {
      [different.id]: days.map((x) => ({ ...x, provider: "Palette Finance" })),
    },
    now,
  );
  assert.equal(different.history.length, 1);
  assert.equal(different.yield.average7d, null);
});
test("retries on same day replace one daily point, not inflate history or averages", () => {
  const item = row();
  const first = updateHistory([item], {}, now);
  const second = row();
  second.yield.value = 2;
  const next = updateHistory([second], first, now);
  assert.equal(next[item.id].length, 1);
  assert.equal(next[item.id][0].value, 2);
  assert.equal(second.yield.average7d, null);
});
test("retained data is not recorded as a new observation", () => {
  const item = row();
  item.sourceError = true;
  updateHistory([item], {}, "2026-12-22T16:00:00Z");
  assert.deepEqual(item.history, []);
});
test("complete pagination collects every page and preserves duplicate symbols", async () => {
  const r = await fetchCoffee(
    async (url) => {
      const p = Number(new URL(url).searchParams.get("page"));
      return [
        {
          total_count: 3,
          pools:
            p === 1
              ? [pool(), pool({ address: "b" })]
              : [pool({ address: "c" })],
        },
      ];
    },
    { pageSize: 2, maxPages: 3 },
  );
  assert.equal(r.pools.length, 3);
  assert.equal(r.pages, 2);
  assert.equal(r.complete, true);
});
test("repeated, truncated and capped pagination fail closed", async () => {
  await assert.rejects(
    fetchCoffee(async () => [{ total_count: 3, pools: [pool()] }], {
      pageSize: 2,
      maxPages: 3,
    }),
    /Incomplete/,
  );
  await assert.rejects(
    fetchCoffee(
      async () => [{ total_count: 3, pools: [pool(), pool({ address: "b" })] }],
      { pageSize: 2, maxPages: 1 },
    ),
    /limit/,
  );
  await assert.rejects(
    fetchCoffee(async () => ({ pools: [] }), { pageSize: 2, maxPages: 1 }),
    /Invalid/,
  );
});
test("validation rejects duplicate products and missing metric times", () => {
  const document = {
    schemaVersion: "3.0",
    generatedAt: now,
    opportunities: [row()],
  };
  assert.equal(validateCatalog(document), true);
  assert.throws(
    () => validateCatalog({ ...document, opportunities: [row(), row()] }),
    /Duplicate/,
  );
  const broken = row();
  broken.source.fetchedAt = null;
  assert.throws(
    () => validateCatalog({ ...document, opportunities: [broken] }),
    /timestamp/,
  );
});
test("full collector fails when both providers fail, keeps old dates", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "tdb-test-"));
  try {
    await fs.mkdir(path.join(directory, "data"));
    await fs.writeFile(
      path.join(directory, "data/market-catalog.json"),
      JSON.stringify({
        schemaVersion: "3.0",
        generatedAt: now,
        opportunities: [row()],
      }),
    );
    await assert.rejects(
      build(directory, async () => {
        throw new Error("Unavailable");
      }),
      /Both sources/,
    );
    const saved = JSON.parse(
      await fs.readFile(path.join(directory, "data/market-catalog.json")),
    );
    assert.equal(saved.opportunities[0].source.fetchedAt, now);
    assert.equal(saved.opportunities[0].sourceError, true);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test("new build timestamp cannot hide stale, failed or future source observations", () => {
  const document = { schemaVersion: "3.0", generatedAt: now, opportunities: [row()] };
  assert.equal(assertFreshCatalog(document, now).fresh, 1);
  assert.throws(() => assertFreshCatalog(document, "2026-12-22T16:00:00Z"), /No fresh/);
  document.opportunities[0].sourceError = true;
  assert.throws(() => assertFreshCatalog(document, now), /No fresh/);
  document.opportunities[0].sourceError = false;
  assert.equal(catalogHealth(document, "2026-12-20T16:00:00Z").fresh, 0);
});

test("a healthy HTTP response with empty or stale Palette data cannot hide Coffee failure", async () => {
  for (const populated of [false, true]) {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), "tdb-empty-"));
    try {
      await fs.mkdir(path.join(directory, "data"));
      await fs.writeFile(path.join(directory, "data/market-catalog.json"), JSON.stringify({
        schemaVersion: "3.0", generatedAt: now, opportunities: [row()],
      }));
      await assert.rejects(build(directory, async (url) => {
        if (url.includes("top-sources")) return palette(populated ? [
          { source: "EVAA Main Pool USDT", apr: 4, tvlUsd: 12000 },
        ] : []);
        throw new Error("Unavailable");
      }), /No fresh/);
      const health = JSON.parse(await fs.readFile(path.join(directory, "data/health.json")));
      assert.equal(health.status, "error");
      assert.equal(health.summary.fresh, 0);
    } finally { await fs.rm(directory, {recursive: true, force: true}); }
  }
});

test("fresh exact Palette mapping can restore an archived product after Coffee failure", () => {
  const old = {...row(), archived: true, sourceError: true, retentionReason: "missing-or-ineligible"};
  const result = applyPalette([old], palette([{source:mapping.label,apr:1,tvlUsd:14000}]), now);
  assert.equal(result.opportunities[0].archived, undefined);
  assert.equal(result.opportunities[0].sourceError, false);
  assert.equal(result.opportunities[0].yield.value, 1);
});
