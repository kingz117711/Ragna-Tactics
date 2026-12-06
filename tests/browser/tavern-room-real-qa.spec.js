import {test,expect} from '@playwright/test';

for(const width of [940,390])test('real Tavern stays seated as fitted hair and accessories change at '+width,async({page})=>{
 test.setTimeout(65000);
 await page.setViewportSize({width,height:720});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/real-room-fixture',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><style>.private-tavern iframe{width:min(820px,calc(100vw - 16px));height:600px;border:0}.private-tavern iframe[title]{display:block}</style><section class="roster-panel"></section><button id="open">Tavern</button><article class="private-tavern" hidden></article>'}));
 const faults=[];
 page.on('pageerror',e=>faults.push(e.message));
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
 expect(faults).toEqual([]);
});
