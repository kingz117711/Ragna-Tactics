import {test,expect} from '@playwright/test';
import {existsSync} from 'node:fs';
import {join} from 'node:path';

for(const width of [940,390])test('real Tavern stays seated as fitted hair and accessories change at '+width,async({page})=>{
 test.setTimeout(65000);
 await page.setViewportSize({width,height:720});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/real-room-fixture',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><style>.private-tavern iframe{width:min(820px,calc(100vw - 16px));height:600px;border:0}.private-tavern iframe[title]{display:block}</style><section class="roster-panel"></section><button id="open">Tavern</button><article class="private-tavern" hidden></article>'}));
 const faults=[];
 page.on('pageerror',e=>faults.push(e.message));
 // Optional exact-release asset snapshot for sparse QA checkouts. The
 // default still serves the checked-in native files unchanged.
 if(process.env.RT_TAVERN_RELEASE_ASSETS){
  await page.route('**/assets/tavern-37ce29448945/**',r=>{
   const filename=new URL(r.request().url()).pathname.split('/').at(-1);
   if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]*\.(js|html|webp)$/.test(filename))return r.continue();
   const path=join(process.env.RT_TAVERN_RELEASE_ASSETS,filename);
   return existsSync(path)?r.fulfill({path,headers:{'Access-Control-Allow-Origin':'*'}}):r.continue();
  });
 }
 await page.goto('/real-room-fixture');
 await page.evaluate(async()=>{
  const {createTavern}=await import('/src/tavern.js');
  let roster=[
   {id:'a',job:'knight',sex:'m',name:'Sir Test',appearance:{hairStyle:30,hairDye:1,outfitDye:110,accessories:{Head:'classicHat',Back:'sorcererCape'}}},
   {id:'b',job:'mage',sex:'f',name:'Lady Test',appearance:{accessories:{Head:'classicHat'}}}
  ];
  const open=document.querySelector('#open');
  const tavern=createTavern(document.querySelector('.private-tavern'),()=>roster);
  open.onclick=()=>tavern.show(open);
  window.changeLook=()=>{roster=roster.map(c=>c.id==='a'?{...c,appearance:{hairStyle:42,hairDye:18,outfitDye:110,accessories:{Back:'sorcererCape'}}}:c);tavern.refreshRoster();};
  window.expandTavernRoster=()=>{
   roster.push({id:'c',job:'swordsman',sex:'f',name:'Sword Test'},
               {id:'d',job:'archer',sex:'m',name:'Bow Test'},
               {id:'e',job:'merchant',sex:'f',name:'Merchant Test'});
   tavern.refreshRoster();
  };
 });
 await page.getByRole('button',{name:'Tavern',exact:true}).click();
 const canvas=page.frameLocator('iframe[title="Tavern map"]').locator('#canvas');
 await expect(canvas).toHaveAttribute('data-painted','2',{timeout:28000});
 await expect(canvas).toHaveAttribute('data-native-outfits',/knight:m/);
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-1:30:1/);
 await expect(canvas).toHaveAttribute('data-native-accessories',/guest-2:classicHat/);
 await expect(canvas).toHaveAttribute('data-native-accessories',/guest-1:[^,]*sorcererCape/);
 await expect(canvas).toHaveAttribute('data-native-dyes',/guest-1:110/);
 await page.locator('#tavern-control').selectOption('guest-1');
 await expect(canvas).toHaveAttribute('data-pose','sit');
 const before=await canvas.getAttribute('data-position');
 await page.evaluate(()=>changeLook());
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-1:42:18/);
 await expect(canvas).not.toHaveAttribute('data-native-accessories',/guest-1:[^,]*classicHat/);
 await expect(canvas).toHaveAttribute('data-native-accessories',/guest-1:[^,]*sorcererCape/);
 await expect(canvas).toHaveAttribute('data-native-outfits',/knight:m/);
 await expect(canvas).toHaveAttribute('data-pose','sit');
 await expect(canvas).toHaveAttribute('data-position',before);
 await expect(canvas).toHaveAttribute('data-controlled-id','guest-1');
 await canvas.screenshot({path:'artifacts/browser/tavern-native-seated-170-'+width+'.png'});
 await page.keyboard.down('d');
 await expect(canvas).toHaveAttribute('data-pose','walk');
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-1:42:18/);
 await page.keyboard.up('d');
 await expect(canvas).toHaveAttribute('data-pose','idle');
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-1:42:18/);
 await page.evaluate(()=>expandTavernRoster());
 await expect(canvas).toHaveAttribute('data-painted','5');
 for(const job of ['knight:m','mage:f','swordsman:f','archer:m','merchant:f'])
   await expect(canvas).toHaveAttribute('data-native-outfits',new RegExp(job));
 await expect(canvas).toHaveAttribute('data-unfitted-guests','');
 await expect(canvas).toHaveAttribute('data-controlled-id','guest-1');
 expect(faults).toEqual([]);
});
