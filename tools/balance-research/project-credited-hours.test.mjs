import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {baseNeed,MAX_BASE_LEVEL} from '../../src/data.js';

const script=fileURLToPath(new URL('./project-credited-hours.mjs',import.meta.url));
const levels=[4,10,23,42,61,76,95,120,145];
const matrix=()=>levels.map(level=>({level,id:'fake-'+level,runs:[
 {seed:41,mode:'active',guided:true,modeledRefill:true,seconds:60,xpPerChar:[1200,600]},
 {seed:41,mode:'offline',guided:true,modeledRefill:false,seconds:120,xpPerChar:[1200,600]}
]}));
function project(bins){
 const dir=mkdtempSync(join(tmpdir(),'credited-projection-'));
 try{
  const file=join(dir,'routes.jsonl');
  writeFileSync(file,bins.map(b=>JSON.stringify(b)).join('\n'));
  return spawnSync(process.execPath,[script,file],{encoding:'utf8',env:{...process.env,ACTIVE_SHARES:'0,0.5,1'}});
 }finally{rmSync(dir,{recursive:true,force:true});}
}
test('applies measured durations and does not average the two characters together',()=>{
 const p=project(matrix());
 assert.equal(p.status,0,p.stderr);
 const {estimates}=JSON.parse(p.stdout);
 const total=Array.from({length:MAX_BASE_LEVEL-1},(_,i)=>baseNeed(i+1)).reduce((a,b)=>a+b,0);
 assert.equal(estimates.length,3);
 for(const [i,baseRate] of [36000,54000,72000].entries()){
  assert.ok(Math.abs(estimates[i].perCharacter[0].tunedHours-total/baseRate)<1e-9);
  assert.ok(Math.abs(estimates[i].hoursForBoth-total/(baseRate/2))<1e-9);
 }
});
test('blank required progress remains unknown instead of extrapolating through it',()=>{
 const bins=matrix();bins[4].runs[0].xpPerChar[1]=0;
 const p=project(bins);assert.equal(p.status,0,p.stderr);
 const {estimates}=JSON.parse(p.stdout);
 assert.equal(estimates[2].hoursForBoth,null);
 assert.ok(estimates[1].hoursForBoth>0);
});
test('refuses to combine active samples with and without modeled restocking',()=>{
 const bins=matrix();bins[4].runs[0].modeledRefill=false;
 const p=project(bins);assert.equal(p.status,1);
 assert.match(p.stderr,/Do not mix active refill policies/);
});
test('keeps refill timing assumptions consistent across anchors',()=>{
 const bins=matrix();
 bins[4].runs[0].refillDelaySeconds={react:30,shop:15};
 const p=project(bins);assert.equal(p.status,1);
 assert.match(p.stderr,/Do not mix active refill delays/);
 for(const b of bins)b.runs[0].refillDelaySeconds={react:30,shop:15};
 const same=project(bins);assert.equal(same.status,0,same.stderr);
 assert.deepEqual(JSON.parse(same.stdout).refillDelaySeconds,{react:30,shop:15});
});
test('accepts an additional measured level but rejects mixing routes at the same level',()=>{
 const bins=matrix();
 bins.push({...bins.at(-1),level:132,id:'alt'});
 const p=project(bins);assert.equal(p.status,0,p.stderr);
 assert.ok(JSON.parse(p.stdout).estimates[0].perCharacter[0].points.some(x=>x.level===132&&x.map==='alt'));
 bins.push({...bins.at(-1),id:'other'});
 const duplicate=project(bins);assert.equal(duplicate.status,1);
 assert.match(duplicate.stderr,/unique level anchors/);
});
test('keeps weapon-access sensitivity out of the baseline projection',()=>{
 const bins=matrix();bins[7].runs[0].oneWeaponTierBehind=true;
 const p=project(bins);assert.equal(p.status,1);
 assert.match(p.stderr,/lower weapon tier sensitivity separately/);
});
test('keeps allowed restock counts consistent across anchors',()=>{
 const bins=matrix();
 bins[4].runs[0].maxRefills=4;
 const p=project(bins);assert.equal(p.status,1);
 assert.match(p.stderr,/Do not mix active refill caps/);
 for(const b of bins)b.runs[0].maxRefills=4;
 const same=project(bins);assert.equal(same.status,0,same.stderr);
 assert.equal(JSON.parse(same.stdout).maxRefills,4);
});
