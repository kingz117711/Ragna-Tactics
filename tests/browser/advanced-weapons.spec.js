import {test,expect} from '@playwright/test';
import {encodeSave} from '../../src/persistence.js';
import {createGame,command,stats} from '../../src/sim.js';

for (const width of [1440,390]) test(`native weapons render on real Assassin Cross and Guillotine Cross attacks (${width}px)`,async({page},info)=>{
  await page.setViewportSize({width,height:844});
  const s=createGame(617),[a,b]=s.characters;
  const enemy=s.maps.meadow.monsters.find(m=>Math.abs(m.x)<20&&Math.abs(m.y)<20)||s.maps.meadow.monsters[0];
  Object.assign(enemy,{hp:5000,x:0,y:0,timer:100,targetId:null});
  s.maps.meadow.monsters=[enemy];
  for(const [c,job,x] of [[a,'assassinCross',-1],[b,'guillotineCross',1]]){
    expect(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
    Object.assign(c,{job,level:80,jobLevel:25,buildId:null,x,y:0,home:{x,y:0},order:'hold',status:'holding',targetId:null,attackTimer:1.8,skills:{},activeSkills:[],activeSkill:null,
      tactics:{...c.tactics,autoSkill:false},autoBattle:{...c.autoBattle,radius:32}});
    c.hp=stats(c).hp;c.sp=stats(c).sp;
  }
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await page.waitForFunction(()=>window.__ragnaDebug?.renderer?.sprites?.assets.has('weapon-4059-f-katar'));
  const initial=await page.evaluate(()=>{
    const rd=window.__ragnaDebug.renderer, sprites=rd.sprites;
    window.weaponFrames={};window.sampledMoves={};
    const render=sprites.hero, compose=sprites.heroFrame;
    let actor=null;
    sprites.hero=function(ctx,c,ms,stance,...rest){
      actor={job:c.job,stance,swing:c.attackSwing};
      try {return render.call(this,ctx,c,ms,stance,...rest);}finally{actor=null;}
    };
    sprites.heroFrame=function(job,sex,route,body,hair,bodyIndex,hairIndex,weapon, family, hidden){
      const before=window.weaponFrames[actor?.job]??=new Set();
      if(actor?.stance==='attack'&&actor?.swing>0){
        if(body.metadata.poses[bodyIndex].some(p=>p[7]==='weapon')&&!hidden)before.add('baked:'+route);
        if(weapon?.metadata.poses[weapon.index].some(p=>p[7]==='weapon'))before.add('overlay:'+family+':'+route);
      }else if(actor?.stance==='idle'&&weapon)before.add('unexpected idle overlay');
      return compose.apply(this,arguments);
    };
    return rd.mapId;
  });
  expect(initial).toBe('meadow');
  await page.waitForFunction(()=>{
    const a=window.weaponFrames.assassinCross,b=window.weaponFrames.guillotineCross;
    return a&&b&&[...a].some(v=>v.startsWith('baked:'))&&[...b].some(v=>v.startsWith('overlay:katar:aimed'));
  },null,{timeout:14000});
  const results=await page.evaluate(()=>Object.fromEntries(Object.entries(window.weaponFrames).map(([k,v])=>[k,[...v]])));
  expect(results.assassinCross).not.toContain('unexpected idle overlay');
  expect(results.guillotineCross).not.toContain('unexpected idle overlay');
  await page.screenshot({path:info.outputPath('advanced-weapon-field.png')});

  // Prove the bundled body hides the blade for an unarmed skill without
  // changing the normal attack cached composite. Both pass through Sprites.hero.
  const pixels=await page.evaluate(()=>{
    const sprites=window.__ragnaDebug.renderer.sprites;
    const c={job:'assassinCross',sex:'m'};
    const canvas=document.createElement('canvas');canvas.width=canvas.height=150;
    const ctx=canvas.getContext('2d');ctx.translate(75,120);
    const sample=stance=>{
      ctx.clearRect(-75,-120,150,150);
      sprites.hero(ctx,c,230,stance,6,1);
      return ctx.getImageData(0,0,150,150).data;
    };
    const normal=sample('attack'), hidden=sample('unarmed-swing'), repeat=sample('attack');
    return {different:normal.some((value,i)=>hidden[i]!==value),same:normal.every((value,i)=>repeat[i]===value)};
  });
  expect(pixels).toEqual({different:true,same:true});
});

test('class review loads the selected expansion weapon and respects left-facing attacks',async({page})=>{
  await page.goto('/src/skill-review.html?job=guillotineCross');
  await expect(page.locator('#review-stage')).toHaveAttribute('data-wardrobe','guillotineCross');
  const draws=await page.evaluate(async()=>{
    const {previewWardrobe}=await import('/src/skill-review-wardrobe.js');
    const draw=await previewWardrobe('guillotineCross');
    const response=await fetch('/assets/index.json');const i=await response.json();
    const wanted=i.classWardrobe['weapon-4059-m-katar'].image;
    const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d');
    const original=CanvasRenderingContext2D.prototype.drawImage,seen=[];
    let phase='';
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
      if(image.src?.endsWith('/'+wanted))seen.push(phase);
      return original.call(this,image,...args);
    };
    try {
      phase='idle'; draw(ctx,100,100,null);
      phase='attack'; for(let m=0;m<800;m+=80)draw(ctx,100,100,m/1000,'attack',2);
      phase='unarmed';draw(ctx,100,100,.2,'unarmed-swing',2);
    }finally{CanvasRenderingContext2D.prototype.drawImage=original;}
    return seen;
  });
  expect(draws).toContain('attack');
  expect(draws).not.toContain('idle');
  expect(draws).not.toContain('unarmed');
});

test('Mechanic uses the restored original axe motion in a real field fight',async({page},info)=>{
  await page.setViewportSize({width:390,height:844});
  const s=createGame(617),[c]=s.characters;
  expect(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
  const enemy=s.maps.meadow.monsters[0];
  s.maps.meadow.monsters=[enemy];
  Object.assign(enemy,{hp:5000,x:0,y:0,timer:100,targetId:null});
  Object.assign(c,{job:'mechanic',level:80,jobLevel:25,buildId:null,x:-1,y:0,home:{x:-1,y:0},order:'hold',status:'holding',targetId:null,attackTimer:2.6,skills:{},activeSkills:[],activeSkill:null,
    tactics:{...c.tactics,autoSkill:false},autoBattle:{...c.autoBattle,radius:32}});
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await page.waitForFunction(()=>window.__ragnaDebug?.renderer?.sprites?.assets.has('weapon-4058-m-axe'));
  await page.evaluate(()=>{
    const sprites=window.__ragnaDebug.renderer.sprites,compose=sprites.heroFrame;
    window.mechanicDraws=new Set();
    sprites.heroFrame=function(job,sex,route,body,hair,bodyIndex,hairIndex,weapon,family){
      if(job===4058&&weapon?.metadata.poses[weapon.index].some(p=>p[7]==='weapon'))window.mechanicDraws.add(`${family}:${route}`);
      return compose.apply(this,arguments);
    };
  });
  await page.waitForFunction(()=>[...window.mechanicDraws].some(v=>/^axe:aimed[0-7]$/.test(v)),null,{timeout:12000});
  expect(await page.evaluate(()=>window.__ragnaDebug.renderer.sprites.index.classWardrobe['weapon-4058-m-axe'].motion)).toBe('aimed');
  await page.screenshot({path:info.outputPath('native-mechanic-axe.png')});
});
