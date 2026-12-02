// Proposed analytical policy only. Participants must be server-verified encounter contributors.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
export function levelMultiplier(characterLevel,monsterLevel){
 const d=monsterLevel-characterLevel;
 if(d>=16)return 0;
 if(d>=11)return .5;
 if(d>=-5)return 1;
 if(d>=-15)return .75;
 if(d>=-30)return .35;
 return .10;
}
export function shares(base,monsterLevel,participants,candidates){
 const highest=Math.max(...participants.map(x=>x.level));
 const eligible=candidates.filter(x=>x.active&&highest-x.level<=20&&levelMultiplier(x.level,monsterLevel)>0);
 if(!eligible.length)return candidates.map(x=>({id:x.id,exp:0}));
 const pool=base*(1+.2*(eligible.length-1));
 return candidates.map(x=>({id:x.id,exp:eligible.includes(x)?pool/eligible.length*levelMultiplier(x.level,monsterLevel):0}));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
const p=(id,level)=>({id,level,active:true});
assert.equal(levelMultiplier(50,60),1);assert.equal(levelMultiplier(50,61),.5);assert.equal(levelMultiplier(50,65),.5);assert.equal(levelMultiplier(50,66),0);
assert.equal(levelMultiplier(50,45),1);assert.equal(levelMultiplier(50,44),.75);
assert.equal(levelMultiplier(50,35),.75);assert.equal(levelMultiplier(50,34),.35);
assert.equal(levelMultiplier(50,19),.1);
let a=p('high',70),b=p('low',50);assert.deepEqual(shares(1000,60,[a,b],[a,b]).map(x=>x.exp),[450,600]);
a=p('high',71);assert.deepEqual(shares(1000,60,[a,b],[a,b]).map(x=>x.exp),[750,0]);
a=p('high',65);assert.deepEqual(shares(1000,65,[a,b],[a,b]).map(x=>x.exp),[600,300]);
a=p('high',100);b=p('low',20);assert.deepEqual(shares(1000,100,[a,b],[a,b]).map(x=>x.exp),[1000,0]);
assert.deepEqual(shares(1000,20,[a,b],[b]).map(x=>x.exp),[0]); // out-of-party helper still counts
console.log('scenario,monster_level,contributors,candidate_recipients,base_exp,awards');
for(const [name,m,levels] of [['equal duo',60,[60,60]],['gap 20',60,[70,50]],['monster 15 above low',65,[65,50]],['gap 21',60,[71,50]],['high monster leech',100,[100,20]],['old map helper',20,[100,20]],['solo appropriate',60,[60]],['solo old farm',20,[60]]]){
 const chars=levels.map((l,i)=>p('c'+(i+1),l));const out=shares(1000,m,chars,chars);
 console.log([name,m,levels.join('/'),levels.join('/'),1000,out.map(x=>`${x.id}:${x.exp}`).join('/')].join(','));
}

}
