import {test,expect} from '@playwright/test';

test('both Soul bodies use their native rod and dagger swing paths in every facing',async({page},info)=>{
  const errs=[];page.on('pageerror',e=>errs.push(e.message));
  await page.goto('/src/skill-review?preset=renewal&batch=remaining');
  const result=await page.evaluate(async()=>{
    const {Sprites,attackRoute}=await import('/src/sprites.js');
    const {previewWardrobe}=await import('/src/skill-review-wardrobe.js');
    const s=new Sprites(),idx=await (await fetch('/assets/index.json')).json();
    s.index=idx;s.weaponRecords=new Map(Object.entries(idx.classWardrobe));s.weaponLoads=new Map();
    const C=document.createElement('canvas');
    C.width=8*114;C.height=8*133;C.id='soul-grip-diagnostic';document.body.replaceChildren(C);
    document.body.style.margin='8px';document.body.style.background='#23332d';
    const ctx=C.getContext('2d');ctx.fillStyle='#23332d';ctx.fillRect(0,0,C.width,C.height);
    ctx.fillStyle='#ffe3af';ctx.font='11px sans-serif';
    const result=[];
    const load=async id=>{
      const entry=idx.classWardrobe[id],prefix='/assets/wardrobe/classes/';
      const metadata=await (await fetch(prefix+entry.meta)).json();
      metadata.poses=metadata.poses.map(p=>p.map(i=>metadata.layers[i]));
      const atlas=new Image();atlas.src=prefix+entry.image;await atlas.decode();
      s.assets.set(id,{metadata,atlas});
      return s.assets.get(id);
    };
    for(const [i,[job,native]] of [['soulLinker',4049],['soulReaper',4240]].entries()){
      for(const [z,sex] of ['m','f'].entries()){
        const c={job,sex,stance:'attack'};
        const body=await load(`base-${native}-${sex}`);
        for(const [q,family] of ['rod','dagger'].entries()){
          c.gear=q?{weapon:{itemId:'knife_1201'}}:null;
          const k=s.weaponChoice(c,native);
          const w=await s.weapon(native,sex,k);
          const actual=[];
          const y=(i*4+z*2+q)*133+120;
          for(let direction=0;direction<8;direction++){
            const r=attackRoute(body,'attack',direction,s.equipped(c)?.kind,k,native,sex);
            const pose=w.metadata.actions[r];
            if(!pose)throw Error('weapon route missing '+r);
            const handFrames=pose.frames.filter(f=>w.metadata.poses[f].some(p=>p[7]==='weapon')).length;
            const probe=family==='rod'?4:(pose.frames.length-2);
            const pixels=w.metadata.poses[pose.frames[probe]].find(p=>p[7]==='weapon');
            const x=direction*114+57;
            ctx.fillText(`${native} ${sex} ${family} • ${direction}`,x-50,y-107);
            ctx.save();ctx.translate(x,y);
            const actor=s.hero(ctx,c,probe*pose.delay,'attack',direction,.87);
            ctx.restore();
            actual.push({r,handFrames,frames:pose.frames.length,bodyVisible:!!actor,fit:pixels?.[5]??null});
          }
          result.push({job,native,sex,family,k,actual,duration:s.attackMs(c),macePresent:idx.classWardrobe[`weapon-${native}-${sex}-mace`]!=null});
          if(sex==='m'&&family==='rod'){
            const draw=await previewWardrobe(job),p=document.createElement('canvas');
            p.width=p.height=150;
            const pc=p.getContext('2d');draw(pc,75,124,.4,'attack',6);
            const pixels=pc.getImageData(0,0,150,150);
            if(!pixels.data.some((a,i)=>i%4===3&&a))throw Error('preview did not draw '+job);
          }
        }
      }
    }
    return result;
  });
  expect(errs).toEqual([]);
  expect(result).toHaveLength(8);
  for(const row of result){
    expect(row.k).toBe(row.family);
    expect(row.macePresent).toBe(false);
    expect(row.actual).toHaveLength(8);
    const route=(row.family==='rod')===(row.sex==='f')?'aimed':'swing';
    for(const [dir,v] of row.actual.entries()){
      expect(v.r).toBe(route+dir);
      expect(v.frames).toBe(route==='aimed'?8:9);
      expect(v.handFrames).toBeGreaterThan(2);
      expect(v.bodyVisible).toBe(true);
      if(row.family==='rod')expect(v.fit).toBeGreaterThan(60);
    }
    expect(row.duration).toBe(route==='aimed'?800:900);
  }
  await page.locator('#soul-grip-diagnostic').screenshot({path:info.outputPath('soul-native-grip.png')});
});
