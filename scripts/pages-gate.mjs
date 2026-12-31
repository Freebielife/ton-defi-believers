import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { validateCatalog } from '../collector/yield-engine.mjs';
const feed = 'https://freebielife.github.io/ton-defi-believers/data/market-catalog.json';

export function pagesDecision(localText, publishedText, eventName, now = new Date().toISOString()) {
  const local = JSON.parse(localText);
  validateCatalog(local);
  const current = Date.parse(now), localTime = Date.parse(local.generatedAt);
  if (!Number.isFinite(current) || !Number.isFinite(localTime) || localTime > current + 60000)
    throw new Error('Invalid local build time');
  if (eventName === 'workflow_dispatch') return { deploy: true, reason: 'explicit-deploy' };
  let published;
  try {
    published = JSON.parse(publishedText);
    validateCatalog(published);
    if (!Number.isFinite(Date.parse(published.generatedAt)) || Date.parse(published.generatedAt) > current + 60000)
      throw new Error('Invalid published time');
  } catch { return { deploy: true, reason: 'published-snapshot-unavailable' }; }
  if (localText === publishedText) return { deploy: false, reason: 'already-published' };
  if (Date.parse(published.generatedAt) > localTime) return { deploy: false, reason: 'published-snapshot-is-newer' };
  return { deploy: true, reason: 'new-or-different-snapshot' };
}

export async function runPagesGate(env = process.env, fetcher = fetch, now = new Date().toISOString()) {
  const local = await fs.readFile('public/data/market-catalog.json', 'utf8');
  let published = null;
  if (env.GITHUB_EVENT_NAME !== 'workflow_dispatch') {
    try {
      const response = await fetcher(`${feed}?delivery=${Date.now()}`, {
        cache: 'no-store', signal: AbortSignal.timeout(10000), headers: { accept: 'application/json' },
      });
      if (response.ok) published = await response.text();
    } catch { /* One delivery repair attempt is safe; release/freshness checks still apply. */ }
  }
  const result = pagesDecision(local, published, env.GITHUB_EVENT_NAME, now);
  console.log(JSON.stringify(result));
  if (env.GITHUB_OUTPUT) await fs.appendFile(env.GITHUB_OUTPUT, `deploy=${result.deploy}\n`);
  if (env.GITHUB_STEP_SUMMARY) await fs.appendFile(env.GITHUB_STEP_SUMMARY,
    `### Pages delivery decision\n\nDeploy: ${result.deploy}; reason: ${result.reason}.\n`);
  return result;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await runPagesGate();
