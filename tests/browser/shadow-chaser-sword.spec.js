import { test, expect } from '@playwright/test';

test('male Shadow Chaser draws a native sword overlay for all 72 swings and preserves other weapon routes',async({page})=>{
  await page.route('**/sc-sword-check',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Shadow Chaser sword check</title>'}));
  await page.goto('/sc-sword-check');
  const result=await page.evaluate(async()=>{
    const {Sprites,attackRoute}=await import('/src/sprites.js');
    const {canEquipGear}=await import('/src/sim.js');
    const index=await(await fetch('/assets/index.json')).json(),src='/assets/wardrobe/classes/';
    const native=4065, key='weapon-4065-m-sword';
    const create=()=>{
      const s=new Sprites();s.index=index;s.weaponRecords=new Map(Object.entries(index.classWardrobe));s.weaponLoads=new Map();return s;
    };
    const current=create(), original=create();
    // #171 had no male Shadow Chaser sword entry; keep every existing record.
    original.weaponRecords.delete(key);
    const target=current.weaponRecords.get(key);
    if(target.image!=='atlas-06ed90d1f9ecb0f789ef.png'||target.meta!=='poses-2414ca5901a445d2260e.json')
      throw Error('unverified asset');
    const sample=document.createElement('canvas');sample.width=170;sample.height=156;
    const ctx=sample.getContext('2d',{willReadFrequently:true});
    function capture(s,c,ms,dir){
      ctx.clearRect(0,0,170,156);ctx.save();ctx.translate(85,105);
      const drawn=s.hero(ctx,c,ms,'attack',dir,1);
      ctx.restore();if(!drawn)throw Error('could not render hero');
      return ctx.getImageData(0,0,170,156).data;
    }
    const gear={sword:'armory_weapon_sword_150',dagger:'armory_weapon_dagger_150',bow:'armory_weapon_bow_150'};
    const checks={sword:0,unaffected:0};
    for(const sex of ['m','f']){
      const bodyKey='base-4065-'+sex, rec=index.classWardrobe[bodyKey];
      const metadata=await(await fetch(src+rec.meta)).json();
      if(metadata.layers)metadata.poses=metadata.poses.map(p=>p.map(i=>metadata.layers[i]));
      const atlas=new Image();atlas.src=src+rec.image;await atlas.decode();
      const body={metadata,atlas};
      current.assets.set(bodyKey,body);original.assets.set(bodyKey,body);
      for(const [family,itemId] of Object.entries(gear)){
        if(!canEquipGear('shadowChaser',itemId,150))throw Error('invalid gear '+itemId);
        const c={job:'shadowChaser',sex,gear:{weapon:{itemId}},level:150};
        const old=original.weaponChoice(c,native), next=current.weaponChoice(c,native);
        const changed=sex==='m'&&family==='sword';
        if(next!==family||old!==(changed?null:family))throw Error('bad weapon route '+sex+':'+family+' '+old+' → '+next);
        await original.weapon(native,sex,old);const weapon=await current.weapon(native,sex,next);
        for(let dir=0;dir<8;dir++){
          const route=attackRoute(body,'attack',dir,current.equipped(c)?.kind,next,native,sex);
          const motion=weapon.metadata.actions[route], base=body.metadata.actions[route];
          if(!motion||motion.frames.length!==base.frames.length)throw Error('mismatched action '+route);
          if(changed&&(route!=='swing'+dir || motion.frames.length!==9 || motion.delay!==100 || base.delay!==100))
            throw Error('mismatched native sword timing '+route);
          for(let f=0;f<base.frames.length;f++){
            const ms=f*base.delay;
            const a=capture(current,c,ms,dir),b=capture(original,c,ms,dir);
            const differs=a.some((v,n)=>v!==b[n]);
            if(differs!==changed)throw Error('unexpected rendered frame '+sex+'/'+family+'/'+route+'/'+f);
            checks[changed?'sword':'unaffected']++;
          }
        }
      }
    }
    return checks;
  });
  expect(result.sword).toBe(72);
  expect(result.unaffected).toBeGreaterThan(250);
});
