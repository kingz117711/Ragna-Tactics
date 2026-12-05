import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
for(const {width,height} of [{width:1440,height:900},{width:390,height:844}]){
  test(`original Mage shapes render and replay through the class gallery at ${width}px`,async({page},info)=>{
    await page.setViewportSize({width,height});
    const errors=[];page.on('pageerror',e=>errors.push(e.stack));
    await page.goto('/src/skill-review.html?job=mage&skill=sight');
    const stage=page.locator('#review-stage');
    const previews=[
      ['sight','Sight',.43],
      ['frost_diver','Frost Diver',.74],
      ['soul_strike','Soul Strike',.53],
      ['fire_ball','Fire Ball',.63],
    ];
    for(const [id,name,seconds] of previews){
      await page.locator(`[data-review-skill="${id}"]`).click();
      await expect(page.locator('#review-name')).toHaveText(name);
      await expect(page.locator('#review-coverage')).toContainText('Original art');
      await page.locator('#review-play').click();
      await expect(page.locator('#review-play')).toHaveText('Replay effect');
      // A deterministic second canvas checks the exact gallery renderer without
      // counting the actor’s own animation as proof that FX were drawn.
      const count=await page.evaluate(async({id,seconds})=>{
        const {RoSkillVfx,nativeFxCue,nativeSkill}=await import('/src/ro-skill-vfx.js');
        const vfx=new RoSkillVfx(),ctx=document.createElement('canvas').getContext('2d');
        ctx.canvas.width=640;ctx.canvas.height=400;
        const c={id:'mage',x:174,y:233},t={x:440,y:223},route=nativeSkill(id),cue=nativeFxCue(id,c,t,2);
        await Promise.all([route.book,...(route.layers||[])].map(key=>vfx.load(key).decode()));
        const ans=vfx.draw(ctx,id,cue,seconds,.53,false,1,cue.hits,cue.from);
        const bytes=ctx.getImageData(0,0,640,400).data;
        let n=0;for(let i=3;i<bytes.length;i+=4)if(bytes[i]>32)n++;
        ctx.globalCompositeOperation='destination-over';
        ctx.fillStyle='#202f25';ctx.fillRect(0,0,640,400);
        return [ans,n,cue,ctx.canvas.toDataURL().split(',')[1]];
      },{id,seconds});
      expect(count[0]).toBe(true);
      expect(count[1]).toBeGreaterThan(100);
      if(id==='sight'){expect(count[2].casterId).toBe('mage');expect(count[2].duration).toBeCloseTo(12.2);}
      mkdirSync(info.outputDir,{recursive:true});
      writeFileSync(info.outputPath(id+'-frame.png'),Buffer.from(count[3],'base64'));
      await stage.screenshot({path:info.outputPath(id+'.png')});
    }
    expect(errors).toEqual([]);
  });
}
