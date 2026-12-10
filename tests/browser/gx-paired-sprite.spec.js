import {test,expect} from '@playwright/test';

test('both GX sprites draw the paired attack in all directions without replacing katar or single dagger',async({page},info)=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/src/skill-review?preset=renewal');
  const results=await page.evaluate(async()=>{
    const {Sprites,attackRoute}=await import('/src/sprites.js');
    const s=new Sprites(),idx=await (await fetch('/assets/index.json')).json();
    s.index=idx;s.weaponRecords=new Map(Object.entries(idx.classWardrobe));s.weaponLoads=new Map();
    const c=document.createElement('canvas');c.id='gx-native-pair';c.width=1024;c.height=570;
    c.style.cssText='position:fixed;inset:0;z-index:2147483647;pointer-events:none';
    document.body.append(c);
    const g=c.getContext('2d');g.fillStyle='#233647';g.fillRect(0,0,c.width,c.height);
    const rows=[];
    for (const [row,sex] of ['m','f'].entries()) {
      const key='base-4059-'+sex,entry=idx.classWardrobe[key], prefix='/assets/wardrobe/classes/';
      const metadata=await (await fetch(prefix+entry.meta)).json();
      metadata.poses=metadata.poses.map(p=>p.map(i=>metadata.layers[i]));
      const atlas=new Image();atlas.src=prefix+entry.image;await atlas.decode();
      const body={metadata,atlas};s.assets.set(key,body);
      const cx={job:'guillotineCross',sex,gear:{weapon:{itemId:'armory_weapon_dagger_150'}}};
      const single=s.weaponChoice(cx,4059);
      const katar=s.weaponChoice({...cx,gear:{}},4059); // GX training art
      cx.gear.offhand={itemId:'armory_weapon_dagger_120'};
      const pair=s.weaponChoice(cx,4059);
      const art=await s.weapon(4059,sex,pair);
      const probe=document.createElement('canvas');probe.width=150;probe.height=160;
      const pg=probe.getContext('2d',{willReadFrequently:true});
      let drawn=0,pairedSamples=0;
      for(let d=0;d<8;d++){
        const r=attackRoute(body,'attack',d,s.equipped(cx)?.kind,pair,4059,sex),a=art.metadata.actions[r];
        if(r!=='aimed'+d||a.frames.length!==metadata.actions[r].frames.length)throw Error('paired route mismatch');
        for(let f=0;f<a.frames.length;f++){
          pg.clearRect(0,0,150,160);pg.save();pg.translate(75,130);
          if(s.hero(pg,cx,f*a.delay,'attack',d,1))drawn++;
          pg.restore();
          if(f===2||f===5){
            const weaponLayers=art.metadata.poses[a.frames[f]];
            if(weaponLayers.length>1)pairedSamples++;
            if(!pg.getImageData(0,0,150,160).data.some((p,i)=>i%4===3&&p))throw Error('no composed pixels');
            g.drawImage(probe,0,0,150,160,d*128,(row*2+Number(f===5))*140,128,137);
          }
        }
      }
      rows.push({sex,single,katar,pair,drawn,pairedSamples});
    }
    return rows;
  });
  expect(errors).toEqual([]);
  for(const row of results){
    expect(row.single).toBe('dagger');expect(row.katar).toBe('katar');expect(row.pair).toBe('pairedDagger');
    expect(row.drawn).toBe(64);expect(row.pairedSamples).toBeGreaterThan(0);
  }
  await page.locator('#gx-native-pair').screenshot({path:info.outputPath('gx-paired-dagger-attacks.png')});
});
