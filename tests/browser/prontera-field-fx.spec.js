import {test,expect} from '@playwright/test';
import {createGame,command,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

test('field adapter renders actual transparent source art for every approved donor',async({page})=>{
  test.setTimeout(70_000);
  const outside=[];
  page.on('request',request=>{if(!request.url().startsWith('http://127.0.0.1:'))outside.push(request.url());});
  await page.goto('/src/skillcore.js');
  const result=await page.evaluate(async()=>{
    const [{PronteraFieldFx,pronteraFieldFrame},{APPROVED_PRONTERA_FX}]=await Promise.all([
      import('/src/prontera-field-fx.js'),import('/src/prontera-fx-selections.js')]);
    const painter=new PronteraFieldFx();painter.warm();
    const end=performance.now()+12000;
    while(!painter.deps&&performance.now()<end)await new Promise(r=>setTimeout(r,20));
    if(!painter.deps)throw Error('donor runtime did not warm');
    const art=new Image();art.src='/src/preview/prontera/materials.webp';await art.decode();
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=348;
    const ctx=canvas.getContext('2d',{willReadFrequently:true}),seen={};
    const from={x:174,y:233},to={x:440,y:223};
    for(const id of Object.keys(APPROVED_PRONTERA_FX)){
      painter.beginFrame([],'meadow');
      const cue={id,castName:from,pronteraTarget:to,pronteraFxId:id};
      for(const now of [.12,.30,.48,.72,.96,1.30,1.7,2.2]){
        ctx.clearRect(0,0,640,348);
        const frame=pronteraFieldFrame(cue,p=>p,now,.64,false);
        painter.draw(ctx,frame);
        const data=ctx.getImageData(0,0,640,348).data;
        let n=0;for(let i=3;i<data.length;i+=4)if(data[i]>30)n++;
        if(n>18){seen[id]=n;break;}
      }
    }
    return {seen,missing:Object.keys(APPROVED_PRONTERA_FX).filter(id=>!seen[id])};
  });
  expect(result.missing).toEqual([]);
  expect(outside).toEqual([]);
  expect(Object.keys(result.seen)).toHaveLength(83);
});

test('selected visual plays after a real manual field cast without replacing the damage event',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const s=createGame(73),hero=s.characters[0];
  Object.assign(hero,{job:'warlock',jobLevel:55,level:100,skills:{wl_jack_frost:5},manualHotbar:['wl_jack_frost',null,null,null,null,null,null,null],activeSkills:[],activeSkill:null});
  command(s,{type:'deploy',ids:[hero.id],mapId:'meadow'});
  Object.assign(hero,{hp:stats(hero).hp,sp:stats(hero).sp,order:'hold',attackTimer:90,autoBuffEnabled:false,tactics:{...hero.tactics,autoSkill:false},autoBattle:{...hero.autoBattle,enabled:false}});
  const victim=s.maps.meadow.monsters.find(m=>m.kind==='poring'&&!m.isElite&&!m.isMiniBoss);
  Object.assign(victim,{x:hero.x+1.2,y:hero.y,hp:5000,home:{x:hero.x+1.2,y:hero.y},timer:90,stopped:90});
  s.maps.meadow.monsters=[victim];
  await page.addInitScript(raw=>{
    localStorage.setItem('ragna-tactics:save:v1',raw);
    const context=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/.test(type)?null:context.call(this,type,...args);};
    const draw=CanvasRenderingContext2D.prototype.drawImage;window.donorPixels=0;
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
      if(this.canvas.id==='battlefield'&&image instanceof HTMLCanvasElement&&image.width===640&&image.height===348){
        const pixels=image.getContext('2d')?.getImageData(0,0,640,348).data;
        if(pixels)for(let i=3;i<pixels.length;i+=4)if(pixels[i]>30){window.donorPixels++;break;}
      }
      return draw.call(this,image,...args);
    };
  },encodeSave(s));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#map-transition')).toBeHidden();
  await expect(page.locator('#loading')).toBeHidden({timeout:25_000});
  await page.waitForFunction(()=>window.__ragnaDebug?.renderer.previousFrame?.state);
  await page.evaluate(()=>{
    const r=window.__ragnaDebug.renderer,actor=r.previousFrame.state.characters[0];
    r.centerOn(actor);r.followId=actor.id;
  });
  await page.getByRole('button',{name:'1: Jack Frost'}).click();
  await expect.poll(()=>page.evaluate(()=>window.donorPixels)).toBeGreaterThan(0);
  const live=await page.evaluate(()=>{
    const s=window.__ragnaDebug.renderer.previousFrame.state;
    return {cue:s.effects.find(e=>e.pronteraFxId==='wl_jack_frost'),hp:s.maps.meadow.monsters[0].hp};
  });
  expect(live.cue?.kind).toBe('skill');
  expect(live.hp).toBeLessThan(5000);
});
