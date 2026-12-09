import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const [width,kind] of [[1440,'oratio'],[390,'renovatio']])test(kind+' uses the reference texture in field combat at '+width,async({page})=>{
 test.setTimeout(45000);
 const s=createGame(42),[c,ally]=s.characters;
 Object.assign(c,{job:'archBishop',level:130,jobLevel:65,buildId:null,skills:{ab_oratio:5,ab_renovatio:5},activeSkill:null,activeSkills:[],autoBuffEnabled:false});
 const ids=[c.id,ally.id];
 expect(command(s,{type:'party',ids})).toBeNull();
 expect(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
 for(const v of [c,ally]){
  Object.assign(v,{order:'hold',hp:stats(v).hp*(v===ally?.53:1),sp:stats(v).sp,attackTimer:60,autoBuffEnabled:false,
   tactics:{...v.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0},autoBattle:{...v.autoBattle,enabled:false}});
 }
 const mob=s.maps.meadow.monsters.find(m=>m.kind==='poring'&&!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp&&!m.areaMob);
 s.maps.meadow.monsters=[];
 await page.setViewportSize({width,height:844});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect(page.locator('#map-transition')).toBeHidden();
 await page.waitForFunction(()=>Boolean(window.__ragnaDebug?.renderer?.previousFrame?.state),null,{timeout:10000});
 const image=page.waitForResponse(r=>r.url().endsWith(kind==='oratio'?'/oratio-circle.png':'/renovatio-beam.png')&&r.ok());
 const err=await page.evaluate(async ({kind,mob})=>{
  const {command}=await import('/src/sim.js');
  const {ArchbishopOriginalFx}=await import('/src/archbishop-original-fx.js');
  const source=ArchbishopOriginalFx.prototype.draw;
  window.priestProof=[];
  ArchbishopOriginalFx.prototype.draw=function(ctx,frame){
   const result=source.call(this,ctx,frame);
   if(result)window.priestProof.push({kind:frame.kind,angle:frame.angle,transform:ctx.getTransform().e});
   return result;
  };
  const r=window.__ragnaDebug.renderer;
  // The renderer can refit while lazily loaded map art arrives.
  for(let i=0;!r.previousFrame?.state&&i<120;i++)
   await new Promise(resolve=>requestAnimationFrame(resolve));
  const state=r.previousFrame?.state;
  if(!state)throw Error('No live field snapshot after the map loaded');
  const [caster,ally]=state.characters;
  if(kind==='oratio'){
   const x=caster.x+2,y=caster.y;
   state.maps.meadow.monsters=[{...mob,x,y,home:{x,y},timer:60,statuses:{stun:{remaining:12,potency:0,sourceId:caster.id}}}];
  }else{
   ally.x=caster.x+2;ally.y=caster.y;
  }
  r.camera.zoom=.88;
  r.centerOn(kind==='oratio'?state.maps.meadow.monsters[0]:ally);

  return command(state,{type:'manual-skill',ids:['c1'],skillId:'ab_'+kind,mapId:'meadow',...(kind==='renovatio'?{allyId:'c2'}:{})});
 },{kind,mob});
 expect(err).toBeNull();
 await image;
 await expect.poll(()=>page.evaluate(kind=>window.priestProof.filter(x=>x.kind===kind).length,kind)).toBeGreaterThan(1);
 if(process.env.RT_PRIEST_FX_SCREENSHOTS)await page.locator('#battlefield').screenshot({path:process.env.RT_PRIEST_FX_SCREENSHOTS+'/'+kind+'.png'});
 const counts=await page.evaluate(()=>window.priestProof.map(x=>x.kind));
 expect(new Set(counts)).toEqual(new Set([kind]));
});
