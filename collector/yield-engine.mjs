import {
  protocols,
  paletteMappings,
  settings,
  PALETTE_URL,
  COFFEE_URL,
} from "./yield-config.mjs";

export function number(value) {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    typeof value === "boolean"
  )
    return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function addressKey(value) {
  if (value === "native") return value;
  if (/^-?\d+:[0-9a-f]{64}$/i.test(value || "")) return value.toLowerCase();
  if (/^[\w-]{48}$/.test(value || "")) {
    const bytes = Buffer.from(value, "base64url");
    if (bytes.length === 36)
      return `${bytes.readInt8(1)}:${bytes.subarray(2, 34).toString("hex")}`;
  }
  // Composite lending identifiers must not collapse into one contract row.
  return String(value || "");
}

export function category(symbols) {
  const s = symbols.map((x) => x.toUpperCase());
  if (s.some((x) => /BTC/.test(x))) return "btc";
  if (s.some((x) => /ETH/.test(x))) return "eth";
  if (
    s.some((x) => ["GRAM", "TON"].includes(x)) &&
    s.some((x) => /USD/.test(x))
  )
    return "native-usd";
  if (s.length && s.every((x) => /USD|DAI/.test(x))) return "stable";
  if (
    s.length &&
    s.every((x) =>
      [
        "GRAM",
        "TON",
        "TSTON",
        "STGRAM",
        "STTON",
        "BMGRAM",
        "BMTON",
        "HGRAM",
        "HTON",
        "KTON",
        "STAKED",
        "WSTON",
      ].includes(x),
    )
  )
    return "native";
  return "tokens";
}

function provenance(provider, url, fetchedAt, observedAt = null) {
  return {
    provider,
    url,
    fetchedAt,
    observedAt,
    primarySource: null,
    independentVerification: false,
  };
}

export function normalizeCoffee(pool, fetchedAt) {
  const meta = protocols[pool?.protocol];
  // EVAA is supplied by Palette using explicitly configured product keys.
  // Unsupported/closed providers are not silently advertised.
  if (
    !meta ||
    pool.is_trusted !== true ||
    !pool.address ||
    !Array.isArray(pool.tokens) ||
    !pool.tokens.length
  )
    return null;
  if (
    pool.tokens.some(
      (t) =>
        t.address?.blockchain !== "ton" ||
        t.metadata?.verification === "blacklisted",
    )
  )
    return null;
  const apr = number(pool.pool_statistics?.apr),
    tvl = number(pool.pool_statistics?.tvl_usd);
  if (apr === null || tvl === null || tvl < settings.minimumTvlUsd) return null;
  const tokens = pool.tokens.map((t) => ({
    address: t.address.address,
    symbol: String(t.metadata?.symbol || "?").slice(0, 40),
  }));
  if (tokens.some((t) => !t.address)) return null;
  const [protocol, type, app, logo] = meta;
  const id = `ton:${pool.protocol}:${addressKey(pool.address)}`;
  const directPool = ["stonfi", "stonfi_v2", "dedust", "dedust_v2"].includes(
    pool.protocol,
  );
  const appUrl =
    directPool && /^[\w-]{48}$/.test(pool.address)
      ? `${app}/${pool.address}`
      : app;
  const flag = pool.protocol.startsWith("stonfi")
    ? "ston"
    : pool.protocol.startsWith("dedust")
      ? "dedust"
      : pool.protocol.startsWith("tonco")
        ? "tonco"
        : null;
  return {
    id,
    network: "ton",
    provider: pool.protocol,
    protocol,
    type,
    tokens,
    product: tokens.map((t) => t.symbol).join(" / "),
    address: pool.address,
    category: category(tokens.map((t) => t.symbol)),
    logo,
    flag,
    links: { app: appUrl, exactPool: directPool },
    yield: {
      value: apr,
      metric: "apr",
      window: "reported",
      base: number(pool.pool_statistics.lp_apr),
      rewards: number(pool.pool_statistics.boost_apr),
      average7d: null,
      average30d: null,
      averageSource: null,
    },
    tvlUsd: tvl,
    volume24hUsd: number(pool.pool_statistics.volume_usd),
    source: provenance("Swap.coffee", COFFEE_URL, fetchedAt),
    sourceError: false,
    lowTvl: tvl < settings.lowTvlUsd,
    concentrated:
      ["concentrated_v3", "bidask", "moon_dlmm"].includes(
        pool.pool?.amm_type,
      ) || pool.protocol.startsWith("tonco"),
    deposit: null,
    history: [],
    alternatives: [],
  };
}

export function validTime(value, now) {
  const ms = Date.parse(value);
  return Number.isFinite(ms) && ms <= Date.parse(now) + 60000;
}

export function applyPalette(
  coffee,
  payload,
  fetchedAt,
  history = [],
  statuses = {},
) {
  if (
    !validTime(payload?.fetchedAt, fetchedAt) ||
    !["ton", "usdt", "tokens"].every((k) => Array.isArray(payload?.[k]))
  )
    throw new Error("Invalid Palette snapshot");
  const result = new Map(
    coffee.map((item) => [item.id, structuredClone(item)]),
  );
  const rows = [...payload.ton, ...payload.usdt, ...payload.tokens];
  const skipped = [];
  for (const row of rows) {
    const mapping = paletteMappings.find((m) => m.label === row.source);
    if (
      !mapping ||
      number(row.apr) === null ||
      number(row.tvlUsd) === null ||
      number(row.tvlUsd) < settings.minimumTvlUsd
    ) {
      skipped.push(row.source);
      continue;
    }
    let item;
    if (mapping.address) {
      item = [...result.values()].find(
        (x) =>
          x.provider === mapping.provider &&
          addressKey(x.address) === addressKey(mapping.address),
      );
      // Never join by protocol/ticker, and never invent token identity on a missing mapping.
      if (!item) {
        skipped.push(row.source);
        continue;
      }
      const paletteStale =
        Date.parse(fetchedAt) - Date.parse(payload.fetchedAt) >
        settings.staleAfterHours * 3600000;
      const baseFresh =
        !item.sourceError &&
        Date.parse(fetchedAt) -
          Date.parse(item.source.observedAt || item.source.fetchedAt) <=
          settings.staleAfterHours * 3600000;
      if (paletteStale && baseFresh) {
        skipped.push(row.source);
        continue;
      }
      if (item.source.provider !== "Palette Finance")
        item.alternatives = [
          {
            metric: item.yield.metric,
            value: item.yield.value,
            tvlUsd: item.tvlUsd,
            source: item.source,
          },
        ];
    } else {
      item = {
        id: `ton:palette:${mapping.key}`,
        network: "ton",
        provider: mapping.key,
        protocol: mapping.name,
        type: mapping.type,
        product: row.source,
        address: null,
        category: category([mapping.asset]),
        tokens: [{ symbol: mapping.asset, address: null }],
        logo: mapping.logo || null,
        flag: null,
        links: { app: mapping.app, exactPool: false },
        concentrated: false,
        volume24hUsd: null,
        alternatives: [],
      };
    }
    item.yield = {
      value: number(row.apr),
      metric: "apr",
      window: "reported",
      base: null,
      rewards: null,
      average7d: number(row.avgApr7d),
      average30d: number(row.avgApr30d),
      averageSource: "Palette Finance",
    };
    item.tvlUsd = number(row.tvlUsd);
    item.lowTvl = item.tvlUsd < settings.lowTvlUsd;
    item.source = provenance(
      "Palette Finance",
      PALETTE_URL,
      fetchedAt,
      payload.fetchedAt,
    );
    item.source.key = mapping.key;
    item.sourceError = false;
    delete item.archived;
    delete item.retentionReason;
    item.deposit = statuses[mapping.key] || null;
    item.history = history
      .filter(
        (h) =>
          h.source_key === mapping.key &&
          /^\d{4}-\d{2}-\d{2}$/.test(h.metric_date) &&
          number(h.apr_percent) !== null &&
          validTime(`${h.metric_date}T00:00:00Z`, fetchedAt),
      )
      .map((h) => ({
        date: h.metric_date,
        value: number(h.apr_percent),
        tvlUsd: number(h.tvl_usd),
        metric: "apr",
        provider: "Palette Finance",
      }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-settings.historyDays);
    result.set(item.id, item);
  }
  return { opportunities: [...result.values()], skipped };
}

export function retainMissing(current, previous, health) {
  const rows = new Map(current.map((x) => [x.id, x]));
  if (previous?.schemaVersion !== "3.0") return [...rows.values()];
  for (const old of previous.opportunities || []) {
    if (rows.has(old.id)) continue;
    const failed =
      old.source.provider === "Palette Finance"
        ? health.palette !== "ok"
        : health.coffee !== "ok";
    // A successful HTTP response does not prove that a vanished/zeroed product has no assets.
    // Keep a dated archive, hidden from the default list, until fresh eligible data returns.
    if (old.tvlUsd >= settings.minimumTvlUsd)
      rows.set(old.id, { ...old, sourceError: true,
        archived: failed ? Boolean(old.archived) : true,
        retentionReason: failed ? "source-failed" : "missing-or-ineligible" });
  }
  return [...rows.values()];
}

export function updateHistory(rows, saved, now) {
  const day = now.slice(0, 10),
    cutoff = new Date(Date.parse(now) - settings.historyDays * 86400000)
      .toISOString()
      .slice(0, 10);
  const output = {};
  for (const item of rows) {
    const fresh =
      !item.sourceError &&
      Date.parse(now) -
        Date.parse(item.source.observedAt || item.source.fetchedAt) <=
        settings.staleAfterHours * 3600000;
    const points = new Map(
      [...(saved[item.id] || []), ...(item.history || [])]
        .filter(
          (p) =>
            p.date >= cutoff &&
            p.date <= day &&
            number(p.value) !== null &&
            p.metric === item.yield.metric &&
            p.provider === item.source.provider,
        )
        .map((p) => [p.date, p]),
    );
    if (fresh)
      points.set(day, {
        date: day,
        value: item.yield.value,
        tvlUsd: item.tvlUsd,
        metric: item.yield.metric,
        provider: item.source.provider,
      });
    item.history = [...points.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-settings.historyDays);
    output[item.id] = item.history;
    // Seven actual preceding calendar days, not seven arbitrary or fabricated points.
    if (item.yield.average7d === null) {
      const dates = Array.from({ length: 7 }, (_, i) =>
        new Date(Date.parse(`${day}T00:00:00Z`) - (i + 1) * 86400000)
          .toISOString()
          .slice(0, 10),
      );
      if (dates.every((d) => points.has(d))) {
        item.yield.average7d =
          dates.reduce((sum, d) => sum + points.get(d).value, 0) / 7;
        item.yield.averageSource = "TON DeFi Believers";
      }
    }
  }
  return output;
}

export function validateCatalog(document) {
  if (document.schemaVersion !== "3.0" || !document.opportunities?.length)
    throw new Error("Empty/invalid yield catalog");
  const ids = new Set();
  for (const item of document.opportunities) {
    if (ids.has(item.id)) throw new Error(`Duplicate product ${item.id}`);
    ids.add(item.id);
    if (
      number(item.yield?.value) === null ||
      !["apr", "apy"].includes(item.yield.metric) ||
      number(item.tvlUsd) === null ||
      item.tvlUsd <= 0
    )
      throw new Error(`Invalid metrics ${item.id}`);
    if (
      !validTime(
        item.source?.observedAt || item.source?.fetchedAt,
        document.generatedAt,
      )
    )
      throw new Error(`Invalid timestamp ${item.id}`);
    if (!/^https:\/\//.test(item.links?.app))
      throw new Error(`Invalid link ${item.id}`);
  }
  return true;
}

// Build times do not make retained or old upstream observations fresh.
export function catalogHealth(document, now = new Date().toISOString()) {
  const current = Date.parse(now);
  const maxAge = settings.staleAfterHours * 3600000;
  const rows = document.opportunities || [];
  const fresh = rows.filter((item) => {
    const observed = Date.parse(item.source?.observedAt || item.source?.fetchedAt);
    return !item.sourceError && Number.isFinite(observed) &&
      observed <= current + 60000 && current - observed <= maxAge;
  }).length;
  return { total: rows.length, fresh, stale: rows.length - fresh };
}

export function assertFreshCatalog(document, now = new Date().toISOString()) {
  validateCatalog(document);
  const health = catalogHealth(document, now);
  if (!health.fresh) throw new Error("No fresh yield observations; publication blocked");
  return health;
}
