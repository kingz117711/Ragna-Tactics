import {readFileSync,writeFileSync} from 'node:fs';
import {CUSTOM_HAIR_DYES,transformHairRgba} from '../src/tactics-hair-dyes.js';

// Extend the validated native pixel signatures, without duplicating any atlas images.
const bankFile=new URL('../public/assets/tavern-37ce29448945/seated-hair-bank-v2.js',import.meta.url);
const pre='globalThis.tavernSeatedHairBank=';
const text=readFileSync(bankFile,'utf8').trim();
if(!text.startsWith(pre)||!text.endsWith(';'))throw Error('Invalid Tavern hair bank');
const bank=JSON.parse(text.slice(pre.length,-1));
let changed=0;
for(const [key,head] of Object.entries(bank.heads)){
 const native=head.dyes.slice(0,9);
 if(native.length!==9||native.some(p=>p.length!==native[0].length))throw Error('Unverified native palette '+key);
 head.dyes=[...native];
 for(const [dye] of CUSTOM_HAIR_DYES){
  // Signatures identical across all original colours are fixed face/detail pixels.
  head.dyes[dye]=native[3].map((rgba,i)=>{
   if(native.every(colors=>colors[i]===rgba))return rgba;
   const next=transformHairRgba(rgba,dye);
   if((next&255)!==(rgba&255))throw Error('Tavern dye changed opacity '+key);
   changed+=Number(next!==rgba);
   return next;
  });
 }
}
if(!changed)throw Error('No verified hair colours changed');
writeFileSync(bankFile,pre+JSON.stringify(bank)+';\n');
console.log(Object.keys(bank.heads).length+' hairstyle/body combinations; '+changed+' changed hair colour entries.');
