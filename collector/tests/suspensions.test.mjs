import test from 'node:test';
import assert from 'node:assert/strict';
import { tonAddress, parseSuspensions, refreshSuspensions, applyAvailability, suspensionUrls } from '../suspensions.mjs';
import { normalizeCoffee, retainMissing, updateHistory } from '../yield-engine.mjs';
import { paletteMappings } from '../yield-config.mjs';
const addr = paletteMappings[0].address;
const raw = tonAddress(addr);
const now = '2026-12-30T19:00:00Z';
function friendly(tag=0x51, fill=1) {
 const b=Buffer.alloc(36,fill);b[0]=tag;b[1]=0;
 let crc=0;
 for(const v of b.subarray(0,34)){crc ^= v<<8;for(let i=0;i<8;i++)crc=((crc<<1)^((crc&0x8000)?0x1021:0))&0xffff;}
 b.writeUInt16BE(crc,34);return b.toString('base64url');
}
const unbounce = friendly();
const bounce = friendly(0x11);
const row = {id:'one',provider:'dedust',address:addr,tokens:[],tvlUsd:12000,source:{provider:'Swap.coffee',fetchedAt:now},yield:{value:3,metric:'apr',average7d:null},history:[]};
test('CRC checked mainnet addresses normalize EQ/UQ/raw and reject invalid/testnet',()=>{
 assert.equal(tonAddress(unbounce),tonAddress(bounce));
 assert.equal(tonAddress(raw),raw);
 for(const value of [null,'x', addr.slice(0,47)+'!',friendly(0x91)]) assert.throws(()=>tonAddress(value));
 const b=Buffer.from(unbounce,'base64url');b[35]^=1;assert.throws(()=>tonAddress(b.toString('base64url')),/checksum/);
 assert.deepEqual(parseSuspensions([unbounce,bounce]),[tonAddress(bounce)]);
 for(const v of [[],{},null,['bad']]) assert.throws(()=>parseSuspensions(v));
});
test('valid snapshot plus failures retain timestamps, HTTP errors, timeout and invalid payloads',async()=>{
 const initial=await refreshSuspensions(null,async()=>[addr],now);
 for(const key of Object.keys(suspensionUrls))assert.equal(initial.lists[key].status,'ok');
 for(const failure of ['HTTP 429','HTTP 500','timeout','invalid JSON']){
  const result=await refreshSuspensions(initial,async()=>{throw Error(failure)},'2026-12-31T00:00:00Z');
  assert.equal(result.lists.cpmm_pools.status,'error');
  assert.equal(result.lists.cpmm_pools.fetchedAt,now);
  assert.deepEqual(result.lists.cpmm_pools.restricted,[raw]);
 }
 const missing=await refreshSuspensions(null,async()=>[],now);assert.equal(missing.lists.cpmm_pools.fetchedAt,undefined);
});
test('empty/shrinking lists never automatically lift previously observed restrictions',async()=>{
 const initial=await refreshSuspensions(null,async()=>[addr,unbounce],now);
 const empty=await refreshSuspensions(initial,async()=>[],now);
 assert.equal(empty.lists.cpmm_pools.status,'error');assert.equal(empty.lists.cpmm_pools.restricted.length,2);
 const shrink=await refreshSuspensions(initial,async()=>[unbounce],now);
 assert.equal(shrink.lists.cpmm_pools.status,'review');assert.equal(shrink.lists.cpmm_pools.removedCount,1);
 assert.equal(applyAvailability([row],shrink)[0].availability.status,'restricted');
});
test('pool and Uranus token matching is address based; absent or failed list is unverified',async()=>{
 const state=await refreshSuspensions(null,async()=>[addr],now);
 assert.equal(applyAvailability([row],state)[0].availability.status,'restricted');
 const unrelated={...row,address:unbounce};
 assert.equal(applyAvailability([unrelated],state)[0].availability.reason,'not-listed');
 assert.equal(applyAvailability([unrelated],null)[0].availability.reason,'status-unavailable');
 const tokenRow={...unrelated,provider:'stonfi',tokens:[{address:raw}]};
 assert.equal(applyAvailability([tokenRow],state)[0].availability.reason,'suspended-token');
 const others=applyAvailability([{...unrelated,provider:'stonfi',tokens:[{address:'native'}]}],state)[0];
 assert.equal(others.availability.status,'unverified');
 assert.equal(others.availability.reason,'not-checked');
});
test('zero/ineligible/missing upstream rows retain TVL, timestamps and history without a fabricated observation',()=>{
 const prior={schemaVersion:'3.0',opportunities:[row]};
 const archived=retainMissing([],prior,{coffee:'ok',palette:'ok'});
 assert.equal(archived[0].tvlUsd,12000);assert.equal(archived[0].archived,true);assert.equal(archived[0].sourceError,true);
 const old=[{date:'2026-12-29',value:2,metric:'apr',provider:'Swap.coffee'}];
 updateHistory(archived,{one:old},now);assert.deepEqual(archived[0].history,old);
 const restored=retainMissing([{...row}],{schemaVersion:'3.0',opportunities:archived},{coffee:'ok',palette:'ok'});
 assert.equal(restored[0].archived,undefined);
});

test('loss of the saved list cannot erase restrictions already attached to a product',()=>{
 const previous={opportunities:[{...row,availability:{status:'restricted',reason:'suspended-pool',url:suspensionUrls.cpmm_pools,observedAt:now}}]};
 const current=applyAvailability([row],null,previous)[0];
 assert.equal(current.availability.status,'restricted');assert.equal(current.availability.stale,true);
});

test('collector integration archives zero TVL and restores a later eligible exact product',async()=>{
 const fs=await import('node:fs/promises');const os=await import('node:os');const path=await import('node:path');
 const { build }=await import('../build-yields.mjs');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'defi-zero-'));
 try {
  await fs.mkdir(path.join(dir,'data'));
  const timestamp=new Date().toISOString();
  const make=(address,tvl)=>({address,protocol:'dedust',is_trusted:true,tokens:[{address:{blockchain:'ton',address:'native'},metadata:{symbol:'GRAM'}}],pool_statistics:{apr:3,tvl_usd:tvl}});
  const old=normalizeCoffee(make(addr,12000),timestamp);
  await fs.writeFile(path.join(dir,'data/market-catalog.json'),JSON.stringify({schemaVersion:'3.0',opportunities:[old]}));
  let tvl=0;
  const request=async url=>{
   if(url.includes('/yield/pools'))return [{total_count:2,pools:[make(addr,tvl),make(unbounce,14000)]}];
   if(url.includes('/suspended/'))return [bounce];
   throw Error('fixture unavailable');
  };
  const first=await build(dir,request);
  const saved=first.opportunities.find(item=>item.id===old.id);
  assert.equal(saved.archived,true);assert.equal(saved.tvlUsd,12000);assert.equal(saved.source.fetchedAt,timestamp);
  assert.equal(first.opportunities.filter(item=>!item.sourceError).length,1);
  tvl=13000;
  const second=await build(dir,request);
  const restored=second.opportunities.find(item=>item.id===old.id);
  assert.equal(restored.archived,undefined);assert.equal(restored.sourceError,false);assert.equal(restored.tvlUsd,13000);
 } finally { await fs.rm(dir,{recursive:true,force:true}); }
});
