import { test, expect } from '@playwright/test';

test('phone-width Canvas shows separate falling meteors and a staggered Sonic total', async ({ page }, testInfo) => {
  await page.setViewportSize({width:390,height:840});
  // Text fallback remains valid and lets this test inspect damage values.
  await page.route('**/ro-digits-v1.png', route=>route.abort());
  await page.goto('/?skip-login=1');
  const result=await page.evaluate(async()=>{
    const {Renderer}=await import('/src/renderer.js');
    const {RoSkillVfx}=await import('/src/ro-skill-vfx.js');
    const {createGame,command,stats,advance}=await import('/src/sim.js');
    const canvas=document.createElement('canvas');
    canvas.id='multi-hit-proof'; canvas.width=360;canvas.height=510;
    canvas.style.cssText='z-index:100000;position:fixed;top:20px;left:10px';
    document.body.append(canvas);
    const ctx=canvas.getContext('2d');
    const vfx=new RoSkillVfx();
    await vfx.load('meteor-strike').decode();
    const renderer=Object.assign(Object.create(Renderer.prototype),{
      ctx, camera:{zoom:.6}, reducedMotion:{matches:false}, width:360,height:510,mapId:'meadow',
      roSkillVfx:vfx, combatText:'all',screen:({x,y})=>({x:172+(x+80)*28-(y+36)*14, y:120+(x+80)*12+(y+36)*14}),
    });
    const setup=(job,skill,seed)=>{
      const s=createGame(seed),c=s.characters[0],mapId='meadow';
      Object.assign(c,{job,level:70,jobLevel:45,skills:{[skill]:10},activeSkills:[skill],activeSkill:skill,
        tactics:{...c.tactics,autoSkill:false},attackTimer:20});
      c.hp=stats(c).hp;c.sp=stats(c).sp;
      if(command(s,{type:'deploy',ids:[c.id],mapId}))throw Error('deploy');
      const m=s.maps.meadow.monsters.find(x=>!x.isElite&&!x.isMiniBoss&&!x.isFieldMvp&&!x.areaMob);
      Object.assign(c,{x:-81,y:-36,home:{x:-81,y:-36}});
      Object.assign(m,{x:-80,y:-36,home:{x:-80,y:-36},hp:10000,timer:70,statuses:{stun:{remaining:5,potency:0,sourceId:c.id}}});
      s.maps.meadow.monsters=[m];
      if(command(s,{type:'focus',ids:[c.id],targetId:m.id})||command(s,{type:'skill',ids:[c.id]}))throw Error('cast '+skill);
      return s;
    };
    const meteor=setup('wizard','meteor_storm',41);
    advance(meteor,.71);
    const positioned=[];
    const layer=vfx.layer.bind(vfx);
    vfx.layer=(ctx,key,frame,x,y,...rest)=>{
      positioned.push({key,frame,x,y});
      return layer(ctx,key,frame,x,y,...rest);
    };
    ctx.fillStyle='#202434';ctx.fillRect(0,0,360,510);
    ctx.save();ctx.translate(0,54);renderer.drawMeteorFalls(meteor,0);ctx.restore();
    ctx.fillStyle='#fff';ctx.font='15px sans-serif';ctx.fillText('Meteor Storm: three falling, two staggered next',16,25);
    const rain=[...positioned];
    advance(meteor,1.1);
    positioned.length=0;
    renderer.screen=({x,y})=>({x:172+(x+80)*28-(y+36)*14,y:275+(x+80)*12+(y+36)*14});
    renderer.drawCombatFeedback(meteor.effects.filter(e=>e.kind==='meteor-impact'),0);
    const impacts=[...positioned];
    ctx.fillStyle='#fff';ctx.font='15px sans-serif';ctx.fillText('Each landing uses its own ground point',16,177);
    const sonic=setup('assassin','sonic_blow',1);
    const visible=[];
    const fill=ctx.fillText.bind(ctx);
    ctx.fillText=(str,...args)=>{visible.push(String(str));return fill(str,...args);};
    renderer.screen=()=>({x:179,y:453});
    const selected=sonic.effects.filter(e=>['skill-slice','skill-combo','skill-total'].includes(e.kind));
    renderer.drawCombatFeedback(selected,0);
    const start=visible.splice(0);
    ctx.fillStyle='#202434';ctx.fillRect(0,320,360,190);
    renderer.drawCombatFeedback(selected,.55);
    const mid=visible.splice(0);
    renderer.screen=()=>({x:179,y:504});
    renderer.drawCombatFeedback(selected,1.02);
    const duringFinal=visible.splice(0);
    renderer.drawCombatFeedback(selected,1.47);
    const end=[...visible], final=selected.find(e=>e.kind==='skill-total').text;
    ctx.fillStyle='#fff';ctx.font='15px sans-serif';ctx.fillText('Sonic Blow: hit sequence, then final total',16,345);
    return {rain,impacts,start,mid,duringFinal,end,final};
  });
  expect(result.rain).toHaveLength(3);
  expect(result.rain.every(hit=>hit.key==='meteor-strike'&&hit.frame<8)).toBe(true);
  expect(new Set(result.rain.map(hit=>hit.x)).size).toBe(3);
  expect(result.impacts.length).toBeGreaterThanOrEqual(3);
  expect(result.impacts.every(hit=>hit.frame>=8)).toBe(true);
  expect(result.start).toHaveLength(2);
  expect(result.mid.filter(text=>/^\d+$/.test(text)).length).toBeGreaterThanOrEqual(3);
  expect(result.end).toHaveLength(1);
  expect(result.duringFinal).toContain(result.final);
  expect(result.end).toEqual([result.final]);
  expect([...result.start,...result.mid,...result.duringFinal,...result.end].every(text=>/^\d+$/.test(text))).toBe(true);
  await page.locator('#multi-hit-proof').screenshot({path:testInfo.outputPath('meteor-sonic-phone.png')});
});
