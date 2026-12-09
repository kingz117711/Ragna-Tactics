import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [1440,390])test('approved Praefatio ward draws on cast and shields the party at '+width,async({page})=>{
 const s=createGame(42),[c,ally]=s.characters;
 Object.assign(c,{job:'archBishop',level:130,jobLevel:65,buildId:null,skills:{kyrie_eleison:5,praefatio:5},activeSkill:null,activeSkills:[],autoBuffEnabled:false});
 expect(command(s,{type:'party',ids:[c.id,ally.id]})).toBeNull();
 expect(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
 for(const v of [c,ally])Object.assign(v,{order:'hold',hp:stats(v).hp,sp:stats(v).sp,attackTimer:60,autoBuffEnabled:false,tactics:{...v.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0},autoBattle:{...v.autoBattle,enabled:false}});
 s.maps.meadow.monsters=[];
 await page.setViewportSize({width,height:844});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect(page.locator('#map-transition')).toBeHidden();
 await page.waitForFunction(()=>Boolean(window.__ragnaDebug?.renderer?.previousFrame?.state),null,{timeout:10000});
 const result=await page.evaluate(async ()=>{
  const {command}=await import('/src/sim.js');
  const {supportTimed}=await import('/src/support-ro-skills.js');
  const {PronteraFieldFx}=await import('/src/prontera-field-fx.js');
  window.wardFrames=[];
  const draws=PronteraFieldFx.prototype.draw;
  PronteraFieldFx.prototype.draw=function(ctx,e,...rest){
   const drawn=draws.call(this,ctx,e,...rest);
   if(drawn&&e.donor==='ab_ward')window.wardFrames.push(e.donor);
   return drawn;
  };
  const r=window.__ragnaDebug.renderer;
  for(let i=0;!r.previousFrame?.state&&i<120;i++)await new Promise(resolve=>requestAnimationFrame(resolve));
  const state=r.previousFrame?.state;
  const [caster,ally]=state.characters;
  ally.x=caster.x+1;ally.y=caster.y;
  r.camera.zoom=.88;
  r.centerOn(caster);
  const result=command(state,{type:'manual-skill',ids:[caster.id],skillId:'praefatio',mapId:'meadow'});
  return {result,shields:[caster,ally].map(a=>supportTimed(a,'praefatio')?.hp??0),
   cues:state.effects.filter(e=>e.pronteraFxId==='praefatio').length};
 });
 expect(result.result).toBeNull();
 expect(result.shields.every(hp=>hp>0)).toBeTruthy();
 expect(result.cues).toBe(1);
 await expect.poll(()=>page.evaluate(()=>window.wardFrames.length),{timeout:10000}).toBeGreaterThan(1);
 const protectedAlly=page.locator('#field-buffs-c2');
 await expect(protectedAlly).toHaveAttribute('aria-label',/Praefatio shield · Up to 7 hits left/);
 await page.evaluate(async ()=>{
  const {absorbPraefatio}=await import('/src/support-ro-skills.js');
  const state=window.__ragnaDebug.renderer.previousFrame.state;
  absorbPraefatio(state.characters[1],1);
 });
 await expect(protectedAlly).toHaveAttribute('aria-label',/Praefatio shield · Up to 6 hits left/);
 await page.evaluate(async ()=>{
  const {absorbPraefatio}=await import('/src/support-ro-skills.js');
  const state=window.__ragnaDebug.renderer.previousFrame.state;
  absorbPraefatio(state.characters[1],100000000);
 });
 await expect(protectedAlly).not.toBeVisible();
 await expect(page.locator('#field-buffs-c1')).toHaveAttribute('aria-label',/Praefatio shield/);
 if(process.env.RT_WARD_SHOTS)await page.locator('#battlefield').screenshot({path:process.env.RT_WARD_SHOTS+'/praefatio-'+width+'.png'});
});
