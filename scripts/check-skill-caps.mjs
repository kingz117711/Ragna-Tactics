// Validate the hand-reviewed reference without downloading anything or
// guessing skill identity from similar names, range mappings or job IDs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {SKILLS} from '../src/data.js';
import ranges from '../src/skill-ranges.json' with {type:'json'};

const db=new Map();
const input=process.argv[2];
if(input){
  const raw=readFileSync(input);
  assert.equal(createHash('sha256').update(raw).digest('hex'),ranges.source.sha256,'Unexpected Renewal database revision');
  // Only the four scalar header fields, in this exact pinned source.
  const header=/^  - Id: \d+[^\n]*\n    Name: (\S+)\n    Description: (.+)\n    MaxLevel: (\d+)/gm;
  for(const [,code,name,level] of raw.toString().matchAll(header))db.set(code,{name,level});
}
const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const seen=new Set(),jobs=new Set();
const doc=readFileSync(new URL('../docs/SKILL-CAP-REFERENCE.md',import.meta.url),'utf8');
let compared=0;
for(const line of doc.split('\n')){
  if(!line.startsWith('| ')||!line.includes('`'))continue;
  const [,job,key,name,rank,code,level,kind]=line.split('|').map(cell=>cell.trim());
  const id=key.slice(1,-1),skill=SKILLS[id];
  assert.ok(skill&&!seen.has(id),`Unknown or duplicate skill ${id}`);
  seen.add(id);jobs.add(job);
  assert.deepEqual([job,name,rank],[skill.job,skill.name,String(skill.maxRank)],id);
  if(kind==='local / unresolved'){
    assert.deepEqual([code,level],['—','—'],id);
    continue;
  }
  assert.ok(['name','candidate'].includes(kind)&&Number(level)>0,id);
  if(input){
    const row=db.get(code);
    assert.equal(row?.level,level,`${id}: ${code}`);
    assert.equal(normalize(name)===normalize(row.name),kind==='name',id);
    compared++;
  }
}
assert.deepEqual(Object.keys(SKILLS).filter(id=>!seen.has(id)),[],'Missing skill IDs');
console.log(`${seen.size} local caps across ${jobs.size} jobs; ${compared} source rows checked.`);
