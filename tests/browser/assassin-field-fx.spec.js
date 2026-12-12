import {test,expect} from '@playwright/test';
import {createGame,command,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [390,1280])test('Meteor Assault paints beyond the victim without widening combat range at '+width,async({page})=>{
  test.setTimeout(60000);
  const state=createGame(41),hero=state.characters[0],mapId='meadow',ids=[hero.id];
  Object.assign(hero,{job:'assassin',level:70,jobLevel:45,skills:{meteor_assault:8},
    activeSkills:['meteor_assault'],activeSkill:'meteor_assault',attackTimer:30,
    autoBattle:{...hero.autoBattle,enabled:false},tactics:{...hero.tactics,autoSkill:false}});
  expect(command(state,{type:'deploy',ids,mapId})).toBeNull();
  hero.hp=stats(hero).hp;hero.sp=stats(hero).sp;
  await page.setViewportSize({width,height:844});
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state));
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1');
  await page.waitForFunction(()=>window.__ragnaDebug?.renderer.previousFrame);
  const [target,other]=state.maps.meadow.monsters.filter(m=>!m.isElite&&!m.isFieldMvp&&!m.isMiniBoss&&!m.areaMob);
  Object.assign(hero,{x:-76,y:-33});
  Object.assign(target,{hp:90000,x:-75,y:-33});
  Object.assign(other,{hp:90000,x:-72,y:-35});
  state.maps.meadow.monsters=[target,other];
  state.effects=[];state.seed=1;
  expect(command(state,{type:'manual-skill',ids,mapId,skillId:'meteor_assault',targetId:target.id})).toBeNull();
  expect(target.hp).toBeLessThan(90000);expect(other.hp).toBe(90000);
  const cue=state.effects.find(e=>e.catalogSound==='meteor_assault');
  expect(cue.assassinTarget).toEqual({x:target.x,y:target.y});
  const pixels=await page.evaluate(cue=>{
    const r=window.__ragnaDebug.renderer;
    r.camera.zoom=.75;r.centerOn(cue.assassinTarget);r.followId=null;r.combatText='hidden';
    const point=r.screen(cue.assassinTarget);
    const canvas=document.createElement('canvas');canvas.width=r.width;canvas.height=r.height;
    const ctx=canvas.getContext('2d');
    const copy=Object.assign(Object.create(Object.getPrototypeOf(r)),r,{ctx});
    copy.drawCombatFeedback([cue],.17,[]);
    const frame=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let far=0,near=0;
    for(let i=3;i<frame.length;i+=4)if(frame[i]>85){
      const dx=Math.abs(((i-3)/4)%canvas.width-point.x);
      if(dx>115)far++;
      if(dx<36)near++;
    }
    return {far,near};
  },cue);
  expect(pixels.far).toBeGreaterThan(100);
  expect(pixels.near).toBeGreaterThan(100);
  expect(errors).toEqual([]);
});

test('Assassin signatures keep distinct silhouettes without colour and leave buff faces clear',async({page})=>{
  await page.goto('/?skip-login=1');
  const result=await page.evaluate(async()=>{
    const {drawAssassinField}=await import('/src/assassin-field-fx.js');
    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    ctx.canvas.width=400;ctx.canvas.height=340;
    const r={ctx,dpr:1,width:400,height:340,mapId:'meadow',screen:p=>p,camera:{zoom:.78},reducedMotion:{matches:false}};
    const target={x:200,y:200};
    const masks=[],obscured=[];
    const buffs=['gx_weapon_blocking','edp','gx_poisoning_weapon','gc_hallucination_walk'];
    for(const catalogSound of [...buffs,'gc_dark_claw','grimtooth','envenom','cloaking','dark_illusion',
      'cross_ripper_slasher','soul_destroyer','gx_poison_smoke','ac_venom_splasher','enchant_poison','hiding']){
      const mask=[];
      for(const age of [.12,.23,.36]){
        ctx.clearRect(0,0,400,340);
        const cue={...target,kind:'skill',mapId:r.mapId,catalogSound,castName:target,life:1.1-age};
        drawAssassinField(r,[cue],[],0);
        const frame=ctx.getImageData(0,0,400,340).data;
        let covered=0;
        for(let y=0;y<340;y+=2)for(let x=0;x<400;x+=2){
          const opaque=frame[(400*y+x)*4+3]>150;
          mask.push(opaque);
          if(opaque&&x>=190&&x<210&&y>=128&&y<146)covered++;
        }
        if(buffs.includes(catalogSound)&&covered>20)obscured.push(catalogSound);
      }
      masks.push(mask.map(v=>v?'1':'0').join(''));
    }
    return {distinct:new Set(masks).size,blank:masks.some(mask=>!mask.includes('1')),obscured};
  });
  expect(result).toEqual({distinct:15,blank:false,obscured:[]});
});

test('Soul Destroyer wave travels from caster to mob in either direction',async({page})=>{
  await page.goto('/?skip-login=1');
  const paths=await page.evaluate(async()=>{
    const {drawAssassinField}=await import('/src/assassin-field-fx.js');
    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    ctx.canvas.width=400;ctx.canvas.height=240;
    const r={ctx,dpr:1,width:400,height:240,mapId:'meadow',screen:p=>p,camera:{zoom:.78},reducedMotion:{matches:false}};
    return [1,-1].map(sign=>{
      const castName={x:200-100*sign,y:140},fieldNativeFx={x:200+100*sign,y:140};
      return [.09,.18,.27,.36,.51].map(age=>{
        ctx.clearRect(0,0,400,240);
        const cue={kind:'skill',mapId:r.mapId,catalogSound:'soul_destroyer',castName,fieldNativeFx,life:1.1-age};
        drawAssassinField(r,[cue],[],0);
        const pixels=ctx.getImageData(0,115,400,1).data;
        let edge=null;
        for(let x=0;x<400;x++)if(pixels[4*x+3]>180)
          edge=Math.max(edge??-Infinity,sign*(x-castName.x));
        return edge;
      });
    });
  });
  for(const path of paths){
    for(let i=0;i<4;i++)expect(Math.abs(path[i]-50*(i+1))).toBeLessThan(3);
    expect(path[4]).toBeNull();
  }
});
