/** Build source-pinned hair pixel selectors. Every native alternative is checked. */
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const cache=process.argv[2]; if(!cache)throw Error('Supply the verified Prontera Grind .SPR/.PAL donor cache.');
const {exact,donorRevision}=JSON.parse(readFileSync('scripts/hair-donor-pins.json'));
const choices=JSON.parse(readFileSync('src/wardrobe-hair-choices.json'));
function source(key){
 const r=exact[key], b=readFileSync(join(cache,key));
 assert.equal(b.length,r.bytes,key);
 assert.equal(createHash('sha256').update(b).digest('hex'),r.sha256,key);
 return b;
}
const rgb=(v,i)=>v.readUIntBE(i*4,3);
const shades={m:{},f:{}};
for(const sex of ['m','f'])for(const id of Object.keys(choices.layered[sex])){
 const key=sex+'-'+id;
 const spr=source(key+'.spr'), pal=Array.from({length:9},(_,i)=>source(key+'-'+i+'.pal'));
 const version=spr.readUInt16LE(2), nr=spr.readUInt16LE(4), nrRgb=version>=0x200?spr.readUInt16LE(6):0;
 let at=version>=0x200?8:6;
 const indexes=new Set(),fixed=new Set();
 for(let cel=0;cel<nr;cel++){
  const w=spr.readUInt16LE(at),h=spr.readUInt16LE(at+2);at+=4;
  let n=w*h;
  if(version>=0x201){n=spr.readUInt16LE(at);at+=2;}
  const end=at+n;
  while(at<end){let x=spr[at++];if(x)indexes.add(x);else if(version>=0x201)at++;}
 }
 // Full-color cels are not recolorable: protect their opaque RGB too.
 for(let cel=0;cel<nrRgb;cel++){
  const w=spr.readUInt16LE(at),h=spr.readUInt16LE(at+2);at+=4;
  for(let i=0;i<w*h;i++,at+=4)if(spr[at])fixed.add(spr.readUIntBE(at+1,3));
 }
 const rows=[...indexes].map(i=>pal.map(x=>rgb(x,i)));
 const protectedColors=new Set([...fixed,...rows.filter(values=>values.every(v=>v===values[0])).map(x=>x[0])]);
 for(const dye of [3,2,0,1,4,5,6,7,8]){
   const map=new Map();let conflict=false;
   for(const values of rows){
     if(values.every(v=>v===values[0]))continue;
     const from=values[dye],to=values[3];
     if(protectedColors.has(from)||(map.has(from)&&map.get(from)!==to)){conflict=true;break;}
     map.set(from,to);
   }
   if(!conflict&&map.size>=3){shades[sex][id]=[dye,[...map].flat()];break;}
 }
 if(!shades[sex][id])console.log('NO SAFE NATIVE SOURCE',key);
}
writeFileSync('src/tactics-hair-source-colors.json',JSON.stringify({v:1,donorRevision,referenceDye:3,shades})+'\n');
console.log('No hair/skin source RGB overlaps across '+Object.values(shades).reduce((a,s)=>a+Object.keys(s).length,0)+' hairstyle/model pairs.');

