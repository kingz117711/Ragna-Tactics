import {test,expect} from '@playwright/test';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {JOBS} from '../../src/data.js';

test('all 57 class bodies of both sexes can sit in the original Tavern',async({page},testInfo)=>{
 test.setTimeout(200000);
 test.skip(!process.env.RT_TAVERN_RELEASE_ASSETS&&!existsSync('public/assets/tavern-37ce29448945/native-look-assassinCross-m-v5.js'),
  'Requires the native Tavern release assets.');
 const classes=Object.keys(JOBS),bodies=classes.flatMap(job=>['m','f'].map(sex=>({job,sex})));
 expect(classes).toHaveLength(57);
 await page.setViewportSize({width:Number(process.env.RT_TAVERN_WIDTH||940),height:800});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/body-coverage-fixture',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><style>.private-tavern iframe{width:min(820px,calc(100vw - 16px));height:600px;border:0}</style><section class="roster-panel"></section><button id="open">Tavern</button><article class="private-tavern" hidden></article>'}));
 const faults=[];page.on('pageerror',e=>faults.push(e.message));
 const path=process.env.RT_TAVERN_RELEASE_ASSETS;
 if(path)await page.route('**/assets/tavern-37ce29448945/**',r=>{
  const name=new URL(r.request().url()).pathname.split('/').at(-1), f=join(path,name);
  return /^[a-zA-Z0-9][a-zA-Z0-9_-]*\.(js|html|webp)$/.test(name)&&existsSync(f)?r.fulfill({path:f,headers:{'Access-Control-Allow-Origin':'*'}}):r.continue();
 });
 await page.goto('/body-coverage-fixture');
 await page.evaluate(async()=>{
  const {createTavern}=await import('/src/tavern.js');
  let roster=[];
  const open=document.querySelector('#open');
  const tavern=createTavern(document.querySelector('.private-tavern'),()=>roster);
  open.onclick=()=>tavern.show(open);
  window.setTestRoster=batch=>{roster=batch.map((c,i)=>({...c,id:'guest-model-'+i,name:c.job+' '+c.sex}));tavern.refreshRoster();};
 });
 await page.evaluate(batch=>setTestRoster(batch),bodies.slice(0,5));
 await page.getByRole('button',{name:'Tavern',exact:true}).click();
 const canvas=page.frameLocator('iframe[title="Tavern map"]').locator('#canvas'), picker=page.locator('#tavern-control');
 const covered=[];
 for(let n=0;n<bodies.length;n+=5){
  const batch=bodies.slice(n,n+5);
  if(n)await page.evaluate(batch=>setTestRoster(batch),batch);
  await expect(canvas).toHaveAttribute('data-painted',String(batch.length),{timeout:9000});
  await expect.poll(async()=>(await canvas.getAttribute('data-native-outfits')||'').split(',').sort(),{timeout:9000}).toEqual(batch.map(x=>x.job+':'+x.sex).sort());
  await expect(canvas).toHaveAttribute('data-unfitted-guests','');
  for(const [i,x] of batch.entries()){
   const guest='guest-'+(i+1);
   await picker.selectOption(guest);
   await expect(canvas).toHaveAttribute('data-controlled-id',guest);
   await expect(canvas).toHaveAttribute('data-pose','sit');
   covered.push(x.job+':'+x.sex);
  }
  if([0,45,95,110].includes(n))await canvas.screenshot({path:testInfo.outputPath('seated-'+n+'.png')});
 }
 expect(new Set(covered).size).toBe(114);
 expect(faults).toEqual([]);
 console.log('Verified seated bodies:',covered.length);
});
