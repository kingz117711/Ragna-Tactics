import { test, expect } from '@playwright/test';

test('Fitting Room accessories loop on the selected facing and still turn on demand', async ({page})=>{
 test.setTimeout(60_000);
 await page.goto('/?skip-login=1&tavern-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30_000});
 await page.evaluate(async()=>{
  const {Sprites}=await import('/src/sprites.js');
  window.wardrobeClock=0;
  const realHero=Sprites.prototype.hero, realComposite=Sprites.prototype.heroFrame;
  Sprites.prototype.hero=function(...args){
   if(args[6]?.accessories?.length)args[7]=window.wardrobeClock;
   return realHero.apply(this,args);
  };
  Sprites.prototype.heroFrame=function(...args){
   const [job,,route,,,,,,,,pieces]=args,piece=pieces?.[0];
   if(piece?.metadata.clock==='independent'){
    const action=piece.metadata.actions[job+':'+route];
    const [delay,frames]=piece.metadata.phaseTracks[action.framesByHost[0]];
    window.wardrobeRendered={route, id:piece.id, index:piece.index, delay, frames};
   }
   return realComposite.apply(this,args);
  };
 });
 await page.getByRole('button',{name:'Tavern',exact:true}).click();
 await page.getByRole('button',{name:'Wardrobe',exact:true}).click();
 const modal=page.getByRole('dialog',{name:'Wardrobe'});
 const render=()=>page.evaluate(()=>window.wardrobeRendered);
 const clock=ms=>page.evaluate(ms=>{window.wardrobeClock=ms;},ms);
 const samples=[
  ['Head','blackHandOfDestiny'],['Head','blackRabbitHeadband'],['Head','fireRedGiant'],
  ['Face','babyGloomUnderneath'],['Face','servantsOfMorocc'],['Face','crowTenguMask'],
  ['Face','charlestonAntenna'],['Mouth','auraOfWisdom'],
 ];
 for(const [slot,name] of samples){
  await clock(0);
  await modal.getByRole('button',{name:slot,exact:true}).click();
  const grid=modal.locator('[data-piece-grid]');
  if(!(await grid.locator('[data-value="none"]').getAttribute('aria-pressed')==='true')){
   await grid.locator('[data-value="none"]').click();
  }
  await grid.locator('[data-value="'+name+'"]').click();
  const id='piece-'+name+'-m';
  await expect.poll(async()=>(await render())?.id).toBe(id);
  const first=await render();
  expect(first.route).toBe('idle0');
  expect(first.frames.length).toBe(24);
  await clock(9*first.delay);
  await expect.poll(async()=>(await render()).index).toBe(first.frames[1]);
  await modal.getByRole('button',{name:'Turn character right'}).click();
  await expect.poll(async()=>(await render()).route).toBe('idle1');
  const next=await render();
  await expect.poll(async()=>(await render()).index).toBe(next.frames[name==='servantsOfMorocc'?0:1]);
  await modal.getByRole('button',{name:'Turn character left'}).click();
  await expect.poll(async()=>(await render()).route).toBe('idle0');
  await grid.locator('[data-value="none"]').click();
 }
});
