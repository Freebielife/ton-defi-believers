import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { hourlyDecision, runHourlyGate } from '../../scripts/hourly-gate.mjs';
import { pagesDecision, runPagesGate } from '../../scripts/pages-gate.mjs';

const sample = JSON.parse(await fs.readFile(new URL('../../data/market-catalog.json', import.meta.url), 'utf8'));
function catalog(at = '2026-12-31T07:20:00Z', observed = at) {
 const data = structuredClone(sample);
 data.generatedAt = at;
 data.opportunities = data.opportunities.slice(0,1);
 data.opportunities[0].sourceError = false;
 data.opportunities[0].source.fetchedAt = observed;
 data.opportunities[0].source.observedAt = observed;
 return data;
}
const time = '2026-12-31T07:47:00Z';

test('second scheduled attempt in the same UTC hour skips an already successful fresh build',()=>{
 const result = hourlyDecision(catalog(), 'schedule', time);
 assert.equal(result.collect, false);assert.equal(result.reason,'hour-already-updated');
 assert.equal(result.fresh,1);assert.equal(result.slotUTC,'2026-12-31T07:00:00.000Z');
});
test('new hour and missed first attempt request one catch-up, including midnight and offset dates',()=>{
 for(const [built,now] of [
  ['2026-12-31T06:20:00Z',time],
  ['2026-12-30T23:59:59Z','2026-12-31T00:00:00Z'],
  ['2026-12-31T08:59:59+02:00','2026-12-31T09:00:00+02:00'],
  ['2026-10-25T02:59:59+03:00','2026-10-25T03:00:00+03:00'],
 ]) assert.equal(hourlyDecision(catalog(built), 'schedule', now).collect,true);
});
test('a long scheduler gap is reported without replaying every historical collection',()=>{
 const result=hourlyDecision(catalog('2026-12-31T00:20:00Z'), 'schedule', time);
 assert.equal(result.collect,true);assert.equal(result.completeHoursWithoutBuild,6);
 assert.equal(result.reason,'no-fresh-observations');
});
test('new build timestamp cannot skip recovery for stale or failed observations',()=>{
 assert.equal(hourlyDecision(catalog(undefined,'2026-12-31T01:00:00Z'),'schedule',time).collect,true);
 const failed=catalog();failed.opportunities[0].sourceError=true;
 assert.equal(hourlyDecision(failed,'schedule',time).collect,true);
});
test('missing, corrupt, future or wrong-schema snapshots never suppress recovery',()=>{
 for(const d of [null,{}, {schemaVersion:'2.0'},catalog('2026-12-31T08:00:00Z')]){
  const result=hourlyDecision(d,'schedule',time);
  assert.equal(result.collect,true);assert.equal(result.reason,'missing-or-invalid-snapshot');
 }
 assert.throws(()=>hourlyDecision(catalog(),'schedule','bad'),/clock/);
});
test('code push and manual recovery remain explicit full collections',()=>{
 for(const event of ['push','workflow_dispatch'])assert.equal(hourlyDecision(catalog(),event,time).collect,true);
});
test('hourly entrypoint writes actual outputs, retries after failure and skips after a successful commit',async()=>{
 const prior=process.cwd();const dir=await fs.mkdtemp(path.join(os.tmpdir(),'defi-gate-'));
 try{
  process.chdir(dir);await fs.mkdir('data');
  const env={GITHUB_EVENT_NAME:'schedule',GITHUB_OUTPUT:path.join(dir,'outputs'),GITHUB_STEP_SUMMARY:path.join(dir,'summary')};
  await fs.writeFile('data/market-catalog.json',JSON.stringify(catalog('2026-12-31T06:20:00Z')));
  assert.equal((await runHourlyGate(env,time)).collect,true);
  // A failed build has not committed a newer snapshot: the second attempt must run.
  assert.equal((await runHourlyGate(env,time)).collect,true);
  await fs.writeFile('data/market-catalog.json',JSON.stringify(catalog()));
  assert.equal((await runHourlyGate(env,time)).collect,false);
  assert.equal(await fs.readFile(env.GITHUB_OUTPUT,'utf8'),'collect=true\ncollect=true\ncollect=false\n');
  assert.match(await fs.readFile(env.GITHUB_STEP_SUMMARY,'utf8'),/hour-already-updated/);
 }finally{process.chdir(prior);await fs.rm(dir,{recursive:true,force:true});}
});
test('same published snapshot skips redundant Pages deployment',()=>{
 const local=JSON.stringify(catalog());
 assert.deepEqual(pagesDecision(local,local,'workflow_run',time),{deploy:false,reason:'already-published'});
});
test('Pages catches up after a failed or absent delivery without needing another data collection',()=>{
 const local=JSON.stringify(catalog());
 for(const remote of [null,'not JSON',JSON.stringify(catalog('2026-12-31T06:20:00Z'))])
  assert.equal(pagesDecision(local,remote,'workflow_run',time).deploy,true);
});
test('Pages never regresses a newer published snapshot, but rejects an impossible future timestamp',()=>{
 const local=JSON.stringify(catalog());
 assert.equal(pagesDecision(local,JSON.stringify(catalog('2026-12-31T07:40:00Z')),'workflow_run',time).deploy,false);
 assert.equal(pagesDecision(local,JSON.stringify(catalog('2026-12-31T08:00:00Z')),'workflow_run',time).deploy,true);
 assert.throws(()=>pagesDecision('{}',local,'workflow_run',time));
});
test('manual Pages recovery bypasses the no-op check',()=>{
 const local=JSON.stringify(catalog());assert.equal(pagesDecision(local,local,'workflow_dispatch',time).deploy,true);
});
test('Pages entrypoint makes one bounded public GET; network failure requests safe repair',async()=>{
 const prior=process.cwd();const dir=await fs.mkdtemp(path.join(os.tmpdir(),'defi-pages-'));
 try{
  process.chdir(dir);await fs.mkdir('public/data',{recursive:true});
  const local=JSON.stringify(catalog());await fs.writeFile('public/data/market-catalog.json',local);
  const env={GITHUB_EVENT_NAME:'workflow_run',GITHUB_OUTPUT:path.join(dir,'output')};let calls=0;
  const result=await runPagesGate(env,async (url,options)=>{
   calls++;assert.match(url,/^https:\/\/freebielife.github.io\/ton-defi-believers\/data\/market-catalog.json\?/);
   assert.equal(options.cache,'no-store');assert(options.signal);
   return {ok:true,text:async()=>local};
  },time);
  assert.equal(calls,1);assert.equal(result.deploy,false);
  assert.equal((await runPagesGate(env,async()=>{throw Error('timeout')},time)).deploy,true);
  assert.equal((await runPagesGate(env,async()=>({ok:false}),time)).deploy,true);
  const manual={...env,GITHUB_EVENT_NAME:'workflow_dispatch'};
  await runPagesGate(manual,async()=>{throw Error('must not request')},time);
  assert.equal(await fs.readFile(env.GITHUB_OUTPUT,'utf8'),'deploy=false\ndeploy=true\ndeploy=true\ndeploy=true\n');
 }finally{process.chdir(prior);await fs.rm(dir,{recursive:true,force:true});}
});

test('partial primary/safety-source failures retry; dated archives alone do not cause extra scans',()=>{
 const primary=catalog();primary.coverage.coffee='error';
 assert.equal(hourlyDecision(primary,'schedule',time).reason,'source-retry-needed');
 const safety=catalog();safety.sources.suspensions.status='degraded';
 assert.equal(hourlyDecision(safety,'schedule',time).collect,true);
 const historical=catalog();const archive=structuredClone(historical.opportunities[0]);
 archive.id+=':archive';archive.archived=true;archive.sourceError=true;
 historical.opportunities.push(archive);
 assert.equal(hourlyDecision(historical,'schedule',time).collect,false);
});

test('external scheduled dispatch respects the UTC gate and retries stale/partial data',()=>{
 const fresh=hourlyDecision(catalog(),'workflow_dispatch',time,'scheduled');
 assert.equal(fresh.collect,false);assert.equal(fresh.trigger,'external-timer');
 const stale=hourlyDecision(catalog('2026-12-31T01:00:00Z'),'workflow_dispatch',time,'scheduled');
 assert.equal(stale.collect,true);assert.equal(stale.trigger,'external-timer');
 const partial=catalog();partial.coverage.coffee='error';
 assert.equal(hourlyDecision(partial,'workflow_dispatch',time,'scheduled').collect,true);
});
test('force/manual/push semantics remain explicit and invalid dispatch modes fail closed',()=>{
 assert.equal(hourlyDecision(catalog(),'workflow_dispatch',time,'force').collect,true);
 assert.equal(hourlyDecision(catalog(),'push',time,'scheduled').collect,true);
 assert.equal(hourlyDecision(catalog(),'schedule',time,'force').trigger,'github-schedule');
 assert.throws(()=>hourlyDecision(catalog(),'workflow_dispatch',time,'unknown'),/Invalid dispatch mode/);
});
test('external timer entrypoint writes a genuine workflow_dispatch no-op result',async()=>{
 const prior=process.cwd();const dir=await fs.mkdtemp(path.join(os.tmpdir(),'defi-external-'));
 try{
  process.chdir(dir);await fs.mkdir('data');await fs.writeFile('data/market-catalog.json',JSON.stringify(catalog()));
  const env={GITHUB_EVENT_NAME:'workflow_dispatch',COLLECTION_MODE:'scheduled',GITHUB_OUTPUT:path.join(dir,'output'),GITHUB_STEP_SUMMARY:path.join(dir,'summary')};
  const result=await runHourlyGate(env,time);
  assert.equal(result.collect,false);assert.equal(result.trigger,'external-timer');
  assert.equal(await fs.readFile(env.GITHUB_OUTPUT,'utf8'),'collect=false\n');
  assert.match(await fs.readFile(env.GITHUB_STEP_SUMMARY,'utf8'),/external-timer/);
 }finally{process.chdir(prior);await fs.rm(dir,{recursive:true,force:true});}
});
