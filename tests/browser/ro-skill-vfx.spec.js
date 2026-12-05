import {test,expect} from '@playwright/test';

test('guest FX panel plays multiple frames from the original Grand Cross texture',async({page},info)=>{
  await page.setViewportSize({width:390,height:844});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1&fx-preview=1');
  await expect(page.locator('#fx-playtest')).toBeVisible();
  await page.getByRole('combobox',{name:'Original skill effect'}).selectOption('grand_cross');
  await page.waitForFunction(()=>window.__ragnaDebug?.renderer.roSkillVfx.images.get('grandcross')?.naturalWidth>0);
  await page.evaluate(()=>{
    const ctx=window.__ragnaDebug.renderer.ctx,draw=ctx.drawImage.bind(ctx);
    window.grandCrossBlits=new Set();
    ctx.drawImage=function(source,...args){
      if(source.src?.endsWith('/ro-skill-fx/grandcross.webp'))window.grandCrossBlits.add(args.slice(0,2).join(','));
      return draw(source,...args);
    };
  });
  await page.getByRole('button',{name:'Play effect'}).click();
  await expect(page.locator('#fx-playtest-caption')).toContainText('Grand Cross');
  await page.waitForFunction(()=>window.grandCrossBlits.size>=4);
  await page.screenshot({path:info.outputPath('native-grand-cross.png')});
  await page.getByRole('button',{name:'Compare crits'}).click();
  await expect(page.locator('#fx-playtest-caption')).toContainText('skill crit sample');
  await page.waitForTimeout(180);
  await page.screenshot({path:info.outputPath('guest-crit-comparison.png')});
  expect(errors).toEqual([]);
});

test('the FX playtest panel stays out of regular gameplay',async({page})=>{
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('#fx-playtest')).toBeHidden();
});

test('Fire Bolt shows both its client projectile and native impact on the guest battlefield',async({page},info)=>{
  await page.setViewportSize({width:390,height:844});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1&fx-preview=1');
  await expect(page.locator('#fx-playtest')).toBeVisible();
  await page.getByRole('combobox',{name:'Original skill effect'}).selectOption('fire_bolt');
  await page.waitForFunction(()=>['fire-bolt-trail','firehit-one','firehit-two','firehit-three']
    .every(key=>window.__ragnaDebug?.renderer.roSkillVfx.images.get(key)?.naturalWidth>0));
  await page.evaluate(()=>{
    const ctx=window.__ragnaDebug.renderer.ctx,draw=ctx.drawImage.bind(ctx);
    window.fireBoltParts=new Set();
    window.fireBoltVertical=false;
    ctx.drawImage=function(source,...args){
      if(/\/ro-skill-fx\/(fire-bolt-trail|firehit-(?:one|two|three))\.webp$/.test(source.src??''))window.fireBoltParts.add(source.src);
      if(source.src?.endsWith('/fire-bolt-trail.webp')){
        const rotation=ctx.getTransform();
        if(Math.abs(rotation.a)<1e-4 && rotation.b>0)window.fireBoltVertical=true;
      }
      return draw(source,...args);
    };
  });
  await page.getByRole('button',{name:'Play effect'}).click();
  await page.waitForFunction(()=>window.fireBoltParts.size>=2 && window.fireBoltVertical);
  await page.screenshot({path:info.outputPath('native-fire-bolt.png')});
  expect(errors).toEqual([]);
});

test('additional Ragnarok skills draw a cold bolt and a distinct Meteor Storm at phone width',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1&fx-preview=1');
  const picker=page.getByRole('combobox',{name:'Original skill effect'});
  await expect(picker).toBeVisible();
  await page.evaluate(()=>{
    const ctx=window.__ragnaDebug.renderer.ctx, draw=ctx.drawImage.bind(ctx);
    window.newOriginalFrames=new Set();
    ctx.drawImage=function(source,...args){
      if(/\/(ice-bolt|ice-ring|meteor-strike)\.webp$/.test(source.src??'')){
        window.newOriginalFrames.add(source.src+':'+args.slice(0,2).join('/'));
      }
      return draw(source,...args);
    };
  });
  for(const [id,books,label] of [
    ['cold_bolt',['ice-bolt','ice-ring'],'Cold Bolt'],
    ['meteor_storm',['meteor-strike'],'Meteor Storm'],
  ]){
    await picker.selectOption(id);
    await page.waitForFunction(books=>books.every(key=>window.__ragnaDebug.renderer.roSkillVfx.images.get(key)?.naturalWidth>0),books);
    await page.getByRole('button',{name:'Play effect'}).click();
    await expect(page.locator('#fx-playtest-caption')).toContainText(label);
    await page.waitForFunction(books=>books.every(key=>[...window.newOriginalFrames].some(v=>v.includes('/'+key+'.webp:'))),books);
  }
  expect(errors).toEqual([]);
});

test('guest can preview an actual original arrow projectile and the Soul Strike trail', async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/?skip-login=1&fx-preview=1');
  const picker=page.getByRole('combobox',{name:'Original skill effect'});
  await expect(picker).toBeVisible();
  await page.evaluate(()=>{
    const ctx=window.__ragnaDebug.renderer.ctx,draw=ctx.drawImage.bind(ctx);
    window.projectilePositions=new Map();
    ctx.drawImage=function(img,...args){
      const key=img.src?.match(/\/(classic-arrow|soul-strike-trail)\.webp$/)?.[1];
      if(key){
        const m=ctx.getTransform();
        if(!window.projectilePositions.has(key))window.projectilePositions.set(key,new Set());
        window.projectilePositions.get(key).add(Math.round(key==='classic-arrow'?m.e:args[4]));
      }
      return draw(img,...args);
    };
  });
  for(const [skill,book] of [['double_strafe','classic-arrow'],['soul_strike','soul-strike-trail']]){
    await picker.selectOption(skill);
    await page.waitForFunction(book=>window.__ragnaDebug.renderer.roSkillVfx.images.get(book)?.naturalWidth>0,book);
    await page.getByRole('button',{name:'Play effect'}).click();
    await page.waitForFunction(book=>window.projectilePositions.get(book)?.size>=3,book);
  }
});

test('Lord of Vermilion uses additive art with no opaque frame edge',async({page})=>{
  await page.goto('/?skip-login=1&fx-preview=1');
  await page.getByRole('combobox',{name:'Original skill effect'}).selectOption('lord_of_vermilion');
  await page.waitForFunction(()=>window.__ragnaDebug.renderer.roSkillVfx.images.get('vermilion')?.naturalWidth>0);
  const stats=await page.evaluate(async()=>{
    const {books}=await (await fetch('/src/ro-skill-vfx.json')).json();
    const {w,h,cols,n}=books.vermilion;
    const renderer=window.__ragnaDebug.renderer, img=renderer.roSkillVfx.images.get('vermilion');
    const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
    let max=0, opaque=0, outer=0;
    for(let i=0;i<n;i++){
      const x=i%cols*w,y=Math.floor(i/cols)*h;
      const pix=ctx.getImageData(x,y,w,h).data;
      const rim=[];
      for(let v=0;v<h;v++)for(let u=0;u<w;u++){
        const a=pix[4*(v*w+u)+3]; opaque=Math.max(opaque,a);
        if(!u||!v||u===w-1||v===h-1)rim.push(a);
        if(Math.hypot((u-(w-1)/2)/(w/2),(v-(h-1)/2)/(h/2))>=1)outer=Math.max(outer,a);
      }
      rim.sort((a,b)=>a-b);max=Math.max(max,rim[Math.floor(rim.length*.9)]);
    }
    window.roVermilionBlend='';
    const root=renderer.ctx, draw=root.drawImage.bind(root);
    root.drawImage=function(source,...args){
      if(source===img)window.roVermilionBlend=root.globalCompositeOperation;
      return draw(source,...args);
    };
    return {max,opaque,outer};
  });
  expect(stats.max).toBe(0);
  expect(stats.outer).toBe(0);
  expect(stats.opaque).toBe(255);
  await page.getByRole('button',{name:'Play effect'}).click();
  await page.waitForFunction(()=>window.roVermilionBlend==='lighter');
});

test('Jupitel Thunder and the Assassin skills render their original source art', async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/?skip-login=1&fx-preview=1');
  await expect(page.locator('#fx-playtest')).toBeVisible();
  const effects={
    jupitel_thunder:['jupitel-orb','jupitel-impact'],
    soul_destroyer:['assassin-purpleslash'],
    meteor_assault_cross:['assassin-purpleslash'],
    grimtooth:['assassin-stone'],
  };
  for(const [id,keys] of Object.entries(effects)){
    await page.getByRole('combobox',{name:'Original skill effect'}).selectOption(id);
    await page.waitForFunction(keys=>keys.every(key=>window.__ragnaDebug?.renderer.roSkillVfx.images.get(key)?.naturalWidth>0),keys);
    await page.evaluate(()=>{
      const ctx=window.__ragnaDebug.renderer.ctx;
      if(!window.visualSeen){const draw=ctx.drawImage.bind(ctx);ctx.drawImage=function(source,...args){
        if(source.src?.includes('/ro-skill-fx/'))window.visualSeen.add(source.src.split('/').at(-1));
        return draw(source,...args);
      };}
      window.visualSeen=new Set();
    });
    await page.getByRole('button',{name:'Play effect'}).click();
    await page.waitForFunction(keys=>keys.every(key=>window.visualSeen?.has(key+'.webp')),keys);
  }
});

test('new client texture routes render on a phone-sized battlefield',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/?skip-login=1&fx-preview=1');
  await expect(page.locator('#fx-playtest')).toBeVisible();
  const effects={
    cart_cannon:['cart-cannon-charge','cart-cannon-travel','cart-cannon-impact'],
    diamond_dust:['diamond-dust'],
    gate_of_hell:['gate-of-hell-charge','gate-of-hell-travel','gate-of-hell-impact'],
    psychic_wave:['psychic-wave'],
    rolling_cutter:['rolling-cutter'],
  };
  for(const [id,keys] of Object.entries(effects)){
    await page.getByRole('combobox',{name:'Original skill effect'}).selectOption(id);
    await page.waitForFunction(keys=>keys.every(key=>window.__ragnaDebug?.renderer.roSkillVfx.images.get(key)?.naturalWidth>0),keys);
    await page.evaluate(()=>{
      const ctx=window.__ragnaDebug.renderer.ctx;
      if(!window.phasesSeen){const draw=ctx.drawImage.bind(ctx);ctx.drawImage=function(source,...args){
        if(source.src?.includes('/ro-skill-fx/'))window.phasesSeen.add(source.src.split('/').at(-1));
        return draw(source,...args);
      };}
      window.phasesSeen=new Set();
    });
    await page.getByRole('button',{name:'Play effect'}).click();
    await page.waitForFunction(keys=>keys.every(key=>window.phasesSeen?.has(key+'.webp')),keys);
  }
});

test('the native Rainstorm, Feint Bomb, Earth Drive and Aqua assets draw in the phone gallery',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1&fx-preview=1');
  const picker=page.getByRole('combobox',{name:'Original skill effect'});
  await expect(picker).toBeVisible();
  await page.evaluate(()=>{
    const ctx=window.__ragnaDebug.renderer.ctx,draw=ctx.drawImage.bind(ctx);
    window.originalVfx=new Map();
    ctx.drawImage=function(source,...args){
      const key=source.src?.match(/\/ro-skill-fx\/([^/]+)\.webp$/)?.[1];
      if(key) {
        if(!window.originalVfx.has(key))window.originalVfx.set(key,new Set());
        window.originalVfx.get(key).add(args.slice(0,2).join('/'));
      }
      return draw(source,...args);
    };
  });
  for(const [id,books] of [
    ['severe_rainstorm',['severe-rainstorm','severe-rainstorm-cast']],
    ['feint_bomb',['feint-bomb']],['earth_drive',['earth-drive']],['aqua_benedicta',['aqua-benedicta']],
  ]){
    await picker.selectOption(id);
    await page.waitForFunction(books=>books.every(key=>window.__ragnaDebug.renderer.roSkillVfx.images.get(key)?.naturalWidth>0),books);
    await page.getByRole('button',{name:'Play effect'}).click();
    await page.waitForFunction(books=>books.every(key=>(window.originalVfx.get(key)?.size??0)>=3),books);
  }
  expect(errors).toEqual([]);
});

test('corrected original no-projectile Arrow skills, Frost Nova, and Judex draw on a phone battlefield',async({page},info)=>{
  await page.setViewportSize({width:390,height:844});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1&fx-preview=1');
  await expect(page.locator('#fx-playtest')).toBeVisible();
  await page.evaluate(()=>{
    const ctx=window.__ragnaDebug.renderer.ctx,draw=ctx.drawImage.bind(ctx);
    window.roExactBlits=new Set();
    ctx.drawImage=function(source,...args){
      if(source.src?.includes('/ro-skill-fx/'))window.roExactBlits.add(source.src.split('/').at(-1));
      return draw(source,...args);
    };
  });
  for(const [id,books] of [
    ['charge_arrow',['archer-alpha-down','archer-alpha-center','mage-hit-pok3']],
    ['arrow_repel',['archer-alpha-down','archer-alpha-center','mage-hit-pok3']],
    ['frost_nova',['mage-frost-diver-ice']],
    ['judex',['heal-ring','holy-light']],
  ]){
    await page.getByRole('combobox',{name:'Original skill effect'}).selectOption(id);
    await page.waitForFunction(keys=>keys.every(k=>window.__ragnaDebug.renderer.roSkillVfx.images.get(k)?.naturalWidth>0),books);
    await page.evaluate(()=>window.roExactBlits.clear());
    await page.getByRole('button',{name:'Play effect'}).click();
    await page.waitForFunction(keys=>keys.every(k=>window.roExactBlits.has(k+'.webp')),books);
    expect(await page.evaluate(()=>[...window.roExactBlits])).not.toContain('classic-arrow.webp');
    await page.screenshot({path:info.outputPath(id+'.png')});
  }
  expect(errors).toEqual([]);
});
