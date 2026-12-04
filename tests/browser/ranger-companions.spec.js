import {test,expect} from '@playwright/test';

for(const [skill,sprite,biteRow,bodyHeight,width] of [
  ['falcon_assault','ranger-falcon.webp',8,128,1440],
  ['warg_strike','ranger-warg.webp',12,136,390],
]){
  test(`Ranger ${skill} uses its own native actor and attack frames`,async({page},info)=>{
    await page.setViewportSize({width,height:880});
    const errors=[];page.on('pageerror',err=>errors.push(err.message));
    await page.addInitScript(()=>{
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      window.companionDraws=[];
      CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
        if(typeof source.src==='string'&&source.src.includes('/ro-companions/'))window.companionDraws.push([source.src.split('/').at(-1),args[1]]);
        return draw.call(this,source,...args);
      };
    });
    await page.goto(`/src/skill-review.html?job=ranger&skill=${skill}`);
    const stage=page.locator('#review-stage');
    await expect(stage).toHaveAttribute('data-wardrobe','ranger');
    await page.locator('#review-play').click();
    await expect(stage).toHaveAttribute('data-replay-mode','combat');
    await page.waitForFunction(({sprite,biteRow,bodyHeight})=>window.companionDraws.some(([src,y])=>src===sprite&&y>=biteRow*bodyHeight),{sprite,biteRow,bodyHeight});
    await expect.poll(()=>page.evaluate(()=>[...new Set(window.companionDraws.map(([src])=>src))].sort())).toEqual(['ranger-falcon.webp','ranger-warg.webp']);
    expect(errors).toEqual([]);
    await stage.screenshot({path:info.outputPath(skill+'.png')});
  });
}

test('a Ranger with both mastery passives keeps both real atlases painted through a Warg Strike',async({page},info)=>{
  await page.setViewportSize({width:390,height:844});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto('/src/skill-review.html?job=ranger&skill=warg_strike');
  const frames=await page.evaluate(async()=>{
    const {HunterCompanions,companionCastCue}=await import('/src/hunter-companion.js');
    const width=500,height=310;
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'),actors=new HunterCompanions();
    const draws=[],draw=ctx.drawImage.bind(ctx);
    ctx.drawImage=(img,...args)=>{
      draws.push({asset:img.src.split('/').at(-1),row:args[1],x:args[4]});
      return draw(img,...args);
    };
    const c={id:'c1',x:160,y:210,job:'ranger',mapId:'meadow',hp:34,direction:0,
      skills:{falconry_mastery:1,warg_mastery:1,warg_strike:1}};
    const entries=[{hero:true,unit:c,position:c}];
    const view={mapId:'meadow',screen:p=>p,zoom:.6,time:0};
    const cue=companionCastCue('warg_strike',c,{x:294,y:178});
    actors.draw(ctx,entries,[],view);
    await Promise.all([...actors.images.values()].map(img=>img.decode()));
    const paint=effects=>{
      ctx.clearRect(0,0,width,height);draws.length=0;
      actors.draw(ctx,entries,effects,view);
      return draws.slice();
    };
    return {idle:paint([]),strike:paint([{mapId:'meadow',customFx:cue,life:cue.duration-cue.impact-.25}])};
  });
  expect(frames.idle.map(d=>d.asset)).toEqual(['ranger-falcon.webp','ranger-warg.webp']);
  expect(frames.strike.map(d=>d.asset)).toEqual(['ranger-falcon.webp','ranger-warg.webp']);
  expect(frames.strike[0]).toEqual(frames.idle[0]);
  expect(frames.strike[1].row).toBeGreaterThanOrEqual(12*136);
  expect(errors).toEqual([]);
});
