import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';

test('Renovatio decodes and plays one support cue with later silent healing pulses',async({page})=>{
 test.setTimeout(50000);
 const state=createGame(42),[c,ally]=state.characters;
 Object.assign(c,{job:'archBishop',jobLevel:65,level:130,buildId:null,skills:{ab_renovatio:5},
   activeSkill:null,activeSkills:[],autoBuffEnabled:false});
 expect(command(state,{type:'party',ids:[c.id,ally.id]})).toBeNull();
 expect(command(state,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
 for(const v of [c,ally]){
  Object.assign(v,{order:'hold',sp:stats(v).sp,hp:stats(v).hp*(v===ally?.53:1),attackTimer:60,autoBuffEnabled:false,
    tactics:{...v.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0},autoBattle:{...v.autoBattle,enabled:false}});
 }
 state.maps.meadow.monsters=[];
 const raw=encodeSave(state);
 expect(decodeSave(raw)?.state.characters[0].skillPointCarry??0).toBeGreaterThanOrEqual(0);
 await page.setViewportSize({width:390,height:844});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),raw);
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect(page.locator('#map-transition')).toBeHidden({timeout:10000});
 await page.getByRole('button',{name:'Open settings'}).click();
 await page.getByRole('checkbox',{name:'Mute Aren'}).check();
 await page.locator('#modal-close').click();
 const response=page.waitForResponse(r=>r.url().endsWith('/sixteenthNight.wav')&&r.ok());
 const error=await page.evaluate(async()=>{
  const {command}=await import('/src/sim.js');
  const {combatAudio}=await import('/src/ro-combat-audio.js');
  const live=window.__ragnaDebug.renderer.previousFrame.state;
  const trace=window.renovatioProof={start:live.characters[1].hp,heal:[],played:[],last:0};
  const play=combatAudio.play.bind(combatAudio),observe=combatAudio.observe.bind(combatAudio);
  combatAudio.play=async(id,opt)=>{
   const result=await play(id,opt);
   if(id==='ab_renovatio')trace.played.push({result,actor:opt.attackActorId});
   return result;
  };
  combatAudio.observe=(s,map)=>{
   for(const e of s.effects)if(e.id>trace.last){trace.last=e.id;if(e.kind==='heal'&&e.fx==='coluceo')trace.heal.push(e.id);}
   return observe(s,map);
  };
  return command(live,{type:'manual-skill',ids:['c1'],skillId:'ab_renovatio',mapId:'meadow',allyId:'c2'});
 });
 expect(error).toBeNull();
 await response;
 await expect.poll(()=>page.evaluate(()=>window.renovatioProof.played)).toEqual([{result:true,actor:null}]);
 await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug.renderer.previousFrame.state.characters[1].hp-window.renovatioProof.start),{timeout:10000}).toBeGreaterThan(15);
 expect(await page.evaluate(()=>window.renovatioProof.played)).toEqual([{result:true,actor:null}]);
});
