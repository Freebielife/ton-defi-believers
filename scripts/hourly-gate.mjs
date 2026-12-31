import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { validateCatalog, catalogHealth } from '../collector/yield-engine.mjs';

export function hourlyDecision(catalog, eventName, now = new Date().toISOString(), mode = 'force') {
  const current = Date.parse(now);
  if (!Number.isFinite(current)) throw new Error('Invalid clock');
  const slot = Math.floor(current / 3600000);
  if (eventName === 'workflow_dispatch' && !['force', 'scheduled'].includes(mode))
    throw new Error('Invalid dispatch mode');
  const externalTimer = eventName === 'workflow_dispatch' && mode === 'scheduled';
  const trigger = externalTimer ? 'external-timer' : eventName === 'schedule' ? 'github-schedule' : 'explicit';
  const base = { trigger, slotUTC: new Date(slot * 3600000).toISOString(), collect: true };
  if (eventName !== 'schedule' && !externalTimer) return { ...base, reason: 'explicit-trigger' };
  let generated;
  try {
    validateCatalog(catalog);
    generated = Date.parse(catalog.generatedAt);
    if (!Number.isFinite(generated) || generated > current) throw new Error('Invalid build time');
  } catch {
    return { ...base, reason: 'missing-or-invalid-snapshot' };
  }
  const health = catalogHealth(catalog, now);
  const previousSlot = Math.floor(generated / 3600000);
  const details = { previousGeneratedAt: catalog.generatedAt, fresh: health.fresh,
    total: health.total, elapsedHours: (current - generated) / 3600000,
    completeHoursWithoutBuild: Math.max(0, slot - previousSlot - 1) };
  if (catalog.coverage?.coffee !== 'ok' || catalog.coverage?.palette !== 'ok' ||
      ['error', 'degraded'].includes(catalog.sources?.suspensions?.status))
    return { ...base, ...details, reason: 'source-retry-needed' };
  if (!health.fresh) return { ...base, ...details, reason: 'no-fresh-observations' };
  return { ...base, ...details, collect: previousSlot !== slot,
    reason: previousSlot === slot ? 'hour-already-updated' : 'new-hour-or-catch-up' };
}

export async function runHourlyGate(env = process.env, now = new Date().toISOString()) {
  let catalog = null;
  try { catalog = JSON.parse(await fs.readFile('data/market-catalog.json', 'utf8')); }
  catch { /* Missing/corrupt data must request recovery, never a successful skip. */ }
  const result = hourlyDecision(catalog, env.GITHUB_EVENT_NAME, now, env.COLLECTION_MODE || 'force');
  console.log(JSON.stringify(result, null, 2));
  if (env.GITHUB_OUTPUT) await fs.appendFile(env.GITHUB_OUTPUT, `collect=${result.collect}\n`);
  if (env.GITHUB_STEP_SUMMARY) await fs.appendFile(env.GITHUB_STEP_SUMMARY,
    `### Hourly update decision\n\nTrigger: ${result.trigger}; UTC slot: ${result.slotUTC}\n\nCollect: ${result.collect}; reason: ${result.reason}.\n\nPrevious build: ${result.previousGeneratedAt || 'unavailable'}; complete hourly slots since last build: ${result.completeHoursWithoutBuild ?? 'unknown'}.\n`);
  if (result.completeHoursWithoutBuild > 0)
    console.log(`::warning::No catalog build in ${result.completeHoursWithoutBuild} complete UTC hour(s); this run will catch up once, without replaying historical API scans.`);
  return result;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await runHourlyGate();
