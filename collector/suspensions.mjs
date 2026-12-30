// Official DeDust lists: address evidence, never proof that an unlisted pool works.
export const suspensionUrls = Object.fromEntries(
  ['cpmm_pools', 'uranus_factories', 'uranus_memes'].map(key =>
    [key, `https://mainnet.api.dedust.io/v4/api/suspended/${key}`]),
);
export function tonAddress(value) {
  if (typeof value !== 'string') throw new Error('Invalid TON address');
  if (/^(0|-1):[a-f0-9]{64}$/i.test(value)) return value.toLowerCase();
  if (!/^[A-Za-z0-9_+/-]{48}$/.test(value)) throw new Error('Invalid TON address');
  const bytes = Buffer.from(value.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  if (bytes.length !== 36 || ![0x11, 0x51].includes(bytes[0]))
    throw new Error('Invalid mainnet TON address tag');
  let crc = 0;
  for (const byte of bytes.subarray(0, 34)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) crc = ((crc << 1) ^ ((crc & 0x8000) ? 0x1021 : 0)) & 0xffff;
  }
  if (crc !== bytes.readUInt16BE(34)) throw new Error('Invalid TON address checksum');
  if (![0, -1].includes(bytes.readInt8(1))) throw new Error('Unsupported workchain');
  return `${bytes.readInt8(1)}:${bytes.subarray(2, 34).toString('hex')}`;
}
export function parseSuspensions(payload) {
  if (!Array.isArray(payload) || !payload.length || payload.length > 100000)
    throw new Error('Empty/invalid suspended list; recovery requires verification');
  return [...new Set(payload.map(tonAddress))].sort();
}
export async function refreshSuspensions(previous, request, now) {
  const lists = {};
  for (const [key, url] of Object.entries(suspensionUrls)) {
    const old = previous?.lists?.[key];
    try {
      const addresses = parseSuspensions(await request(url));
      const at = typeof now === "function" ? now() : now;
      // Removal is not an automatic permission to transact. Keep evidence for review.
      const restricted = [...new Set([...(old?.restricted || []), ...addresses])].sort();
      const removed = restricted.filter(address => !addresses.includes(address));
      lists[key] = { url, addresses, restricted, fetchedAt: at, checkedAt: at,
        status: removed.length ? 'review' : 'ok', removedCount: removed.length };
    } catch (error) {
      const at = typeof now === 'function' ? now() : now;
      lists[key] = { ...(old || {}), url, status: 'error', checkedAt: at,
        message: error.message, restricted: old?.restricted || [], addresses: old?.addresses || [] };
    }
  }
  return { schemaVersion: '1.0', lists };
}
const normalized = value => { try { return tonAddress(value); } catch { return null; } };
export function applyAvailability(rows, snapshot, previous = null) {
  const prior = new Map((previous?.opportunities || []).map(row => [row.id, row]));
  return rows.map(row => {
    const poolList = snapshot?.lists?.cpmm_pools;
    const tokenList = snapshot?.lists?.uranus_memes;
    const pool = normalized(row.address);
    const poolRestricted = pool && poolList?.restricted?.includes(pool);
    const tokenRestricted = row.tokens.some(token => {
      const key = normalized(token.address);
      return key && tokenList?.restricted?.includes(key);
    });
    const dedust = row.provider.startsWith('dedust');
    const relevant = poolRestricted ? poolList : tokenRestricted ? tokenList : dedust ? poolList : null;
    const availability = poolRestricted || tokenRestricted ? {
      status: 'restricted', reason: poolRestricted ? 'suspended-pool' : 'suspended-token',
      url: relevant.url, checkedAt: relevant.checkedAt, observedAt: relevant.fetchedAt,
      stale: relevant.status !== 'ok',
    } : dedust ? {
      status: 'unverified', reason: poolList?.status === 'ok' ? 'not-listed' : 'status-unavailable',
      url: suspensionUrls.cpmm_pools, checkedAt: poolList?.checkedAt || null,
      observedAt: poolList?.fetchedAt || null, stale: poolList?.status !== 'ok',
    } : { status: 'unverified', reason: 'not-checked' };
    const old = prior.get(row.id)?.availability;
    // A missing cache or a removed address cannot silently erase earlier evidence.
    if (old?.status === 'restricted' && availability.status !== 'restricted')
      return { ...row, availability: { ...old, stale: true } };
    return { ...row, availability };
  });
}
