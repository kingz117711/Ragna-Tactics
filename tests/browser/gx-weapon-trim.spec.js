import { test, expect } from '@playwright/test';

test('GX female removes only audited detached weapon pixels; real atlas composites preserve attached blades', async ({page})=>{
  await page.route('**/gx-weapon-check',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>GX weapon check</title>'}));
  await page.goto('/gx-weapon-check');
  const results=await page.evaluate(async()=>{
    const {Sprites}=await import('/src/sprites.js');
    const index=await (await fetch('/assets/index.json')).json();
    const base='/assets/wardrobe/classes/';
    const init=()=>{const s=new Sprites(); s.index=index; s.weaponRecords=new Map(Object.entries(index.classWardrobe)); s.weaponLoads=new Map(); return s;};
    const sprite=init(), expected={
      'f:pairedDagger':{3:4,26:4}, 'f:katar':{3:4,4:5,5:12,27:4,28:5,29:12},
    };
    function unpack(metadata) {return metadata.layers?metadata.poses.map(p=>p.map(i=>metadata.layers[i])):metadata.poses;}
    const readBody=async(sex)=>{
      const record=index.classWardrobe['base-4059-'+sex];
      const metadata=await(await fetch(base+record.meta)).json();
      metadata.poses=unpack(metadata);
      const atlas=new Image();atlas.src=base+record.image;await atlas.decode();
      return {metadata,atlas};
    };
    function snapshot(instance,body,sex,route,frame,weapon,index) {
      const result=instance.heroFrame(4059,sex,route,body,null,frame,null,weapon?{...weapon,index}:null,'audited');
      const canvas=document.createElement('canvas');canvas.width=320;canvas.height=320;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(result.canvas,160+result.left,160+result.top);
      return ctx.getImageData(0,0,320,320).data;
    }
    const report={trimmed:[],composites:0,unchanged:0,untouchedPins:true};
    for(const sex of ['f','m']) {
      const body=await readBody(sex);
      for(const family of ['pairedDagger','katar','dagger']){
        const key='weapon-4059-'+sex+'-'+family, record=index.classWardrobe[key];
        if(!record) throw Error('no '+key);
        const raw=await(await fetch(base+record.meta)).json();
        raw.poses=unpack(raw);
        const fixed=await sprite.weapon(4059,sex,family);
        const declared=expected[sex+':'+family] || {};
        for(const [i,pose] of raw.poses.entries()){
          const trim=declared[i], adjusted=fixed.metadata.poses[i];
          if(!trim){
            if(JSON.stringify(pose)!==JSON.stringify(adjusted))throw Error('unrelated pose '+key+'/'+i);
            report.unchanged++;
            continue;
          }
          const [sx,sy,w,h,x,y,z,name]=pose[0];
          if(JSON.stringify(adjusted)!==JSON.stringify([[sx,sy+trim,w,h-trim,x,y+trim,z,name]]))
            throw Error('bad trim coordinates '+key+'/'+i);
          const references=Object.entries(raw.actions).filter(([,a])=>a.frames.includes(i));
          if(!references.length) throw Error('unreferenced pose '+key+'/'+i);
          report.trimmed.push({family,i});
          for(const [route,action] of references){
            const frame=body.metadata.actions[route].frames[action.frames.indexOf(i)];
            const old=snapshot(init(),body,sex,route,frame,{metadata:raw,atlas:fixed.atlas},i);
            const updated=snapshot(init(),body,sex,route,frame,fixed,i);
            const unarmed=snapshot(init(),body,sex,route,frame,null,i);
            const left=160+x-index.anchor[0],top=160+y-index.anchor[1];
            let erased=0;
            for(let j=0;j<old.length;j+=4){
              if(old[j]===updated[j]&&old[j+1]===updated[j+1]&&old[j+2]===updated[j+2]&&old[j+3]===updated[j+3])continue;
              const px=(j/4)%320,py=Math.floor(j/4/320);
              if(px<left||px>=left+w||py<top||py>=top+trim||updated.slice(j,j+4).some((value,k)=>value!==unarmed[j+k]))
                throw Error('attached composite pixels changed '+JSON.stringify({key,i,px,py,left,top,old:[...old.slice(j,j+4)],updated:[...updated.slice(j,j+4)]}));
              erased++;
            }
            if(!erased)throw Error('no detached pixels removed '+key+'/'+i);
            report.composites++;
          }
        }
        // Even an equivalent atlas under a different manifest pin should not be edited.
        if(Object.keys(declared).length){
          const future=init();
          future.weaponRecords.set(key,{...record,meta:record.meta+'?unmatched=1'});
          const alt=await future.weapon(4059,sex,family);
          report.untouchedPins&&=JSON.stringify(alt.metadata.poses)===JSON.stringify(raw.poses);
        }
      }
    }
    return report;
  });
  expect(results.trimmed).toHaveLength(8);
  expect(results.composites).toBe(16);
  expect(results.unchanged).toBeGreaterThan(100);
  expect(results.untouchedPins).toBe(true);
});
