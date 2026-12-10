import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
const engine=resolve(process.env.RT_COMPARE_BASE??root);
process.env.RT_LAB_SOURCE=engine;
const imp=n=>import(pathToFileURL(join(engine,'src',n+'.js')));
const {configure,newField,start,manual,trace}=await import('./combat-tuning-fixtures.mjs');
const {MAPS,SKILLS,GEAR_ITEMS,FORGE,classBuilds}=await imp('data');
const {stats,activeGearSets,command,canEquipGear,forgePrice}=await imp('sim');
const {onFloor,clearFloorLine,sameFloorRoom}=await imp('dungeon-navigation');
const map='biolabs-crucible';
const rows=[
 ['guillotineCross','rolling_cutter','Armory 140','armory_weapon_katar_140',13],
 ['guillotineCross','rolling_cutter','Exalted 140','progression_katar_140',13],
 ['guillotineCross','rolling_cutter','Armory 150','armory_weapon_katar_150',13],
 ['ranger','aimed_bolt','Armory 140','armory_weapon_bow_140',13],
 ['ranger','aimed_bolt','Exalted 140','progression_bow_140',13],
 ['ranger','aimed_bolt','Armory 150','armory_weapon_bow_150',13],
 ['warlock','wl_crimson_rock','Armory 100, unrefined','armory_weapon_staff_100',0],
 ['warlock','wl_crimson_rock','Spellscale boss set, unrefined','jormungand_2020',0,'dragon_breath_2527'],
 ['warlock','wl_crimson_rock','Armory 140','armory_weapon_staff_140',13],
 ['warlock','wl_crimson_rock','Exalted 140','progression_staff_140',13],
 ['warlock','wl_crimson_rock','Armory 150','armory_weapon_staff_150',13],
 ['warlock','wl_crimson_rock','Armory 150 + crafted Laboratory insignia','armory_weapon_staff_150',13,null,'laboratory_emblem'],
];
const inst=(itemId,refine=0)=>({itemId,refine,uid:'qa:'+itemId,cards:[],affixes:[]});
function probe(row,seed,rotate){
 const [job,skill,label,weapon,refine,garment,forge]=row;
 const s=newField(seed,map), {c}=configure(s,job,classBuilds(job)[0],150);s.characters=[c];
 assert.equal(canEquipGear(job,weapon,150),true,weapon);
 c.gear.weapon=inst(weapon,refine);delete c.gear.offhand;
 if(garment){assert.equal(canEquipGear(job,garment,150),true,garment);c.gear.garment=inst(garment);}
 const train=(id,rank)=>{c.skills[id]=Math.max(c.skills[id]||0,rank);for(const [k,n] of SKILLS[id].prereq)train(k,n);};
 train(skill,SKILLS[skill].maxRank);
 if(forge){
   assert.ok(FORGE[forge]);
   s.inventory.zeny=forgePrice(s,forge);Object.assign(s.inventory.materials,FORGE[forge].materials);
   assert.equal(command(s,{type:'forge',item:forge}),null);
   assert.equal(command(s,{type:'equip',item:forge,ids:[c.id]}),null);
   assert.equal(c.equipment,forge);
 }
 const st=stats(c);
 c.hp=st.hp;c.sp=st.sp;c.autoBuffEnabled=false;
 c.activeSkills=[skill];c.activeSkill=skill;
 const home=MAPS[map].zones.find(x=>onFloor(map,x))??MAPS[map].deploy;
 const options=[1.2,1.35,.9].flatMap(r=>[0,1,2,3,4,5,6,7].map(i=>({x:home.x+r*Math.cos(i*Math.PI/4),y:home.y+r*Math.sin(i*Math.PI/4)})));
 const loc=options.find(p=>onFloor(map,p)&&sameFloorRoom(map,home,p)&&clearFloorLine(map,home,p));
 assert.ok(loc);
 const m=s.maps[map].monsters.find(m=>m.kind==='kathryne'&&!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
 Object.assign(m,loc,{hp:1e10,timer:999,home:{...loc},statuses:{stun:{remaining:99,potency:0,sourceId:c.id}}});s.maps[map].monsters=[m];
 start(s,c,map,rotate,home,rotate?m:null);
 return {s,c,m,map};
}
for(const row of rows){
 const [job,skill,label,weapon,refine,garment,forge]=row;
 for(const seed of [12,51,170]){
   const p=probe(row,seed,false),a=manual(p,skill),st=stats(p.c),q=probe(row,seed,true), b=trace(q.s,q.m,map,24);
   const sets=activeGearSets(p.c).map(g=>g.name);
   if(garment)assert.ok(sets.includes('Spellscale'),JSON.stringify(sets));
   console.log(JSON.stringify({job,label,weapon,refine,garment:garment??null,forge:forge??null,activeSets:sets,seed,atk:st.atk,matk:st.matk,target:p.m.kind,skill,cast:a?.total??0,packet:a?.packet??0,dps:Math.round(b.total/24)}));
 }
}
