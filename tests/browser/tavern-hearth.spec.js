import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

for(const width of [1440,390])test('Hearth Hall keeps the chosen adventurer through Outfit, Wardrobe and Hall at '+width,async({page})=>{
  test.setTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width,height:width===390?844:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('https://**',r=>r.abort());
  const state=createGame(77);
  Object.assign(state.characters[0],{name:'Lark',job:'knight',sex:'m'});
  Object.assign(state.characters[1],{name:'Iris',job:'priest',sex:'f',appearance:{accessories:{Head:'halo'}}});
  await page.addInitScript(({key,raw})=>{
    if(top===window)localStorage.setItem(key,raw);
  },{key:SAVE_KEY,raw:encodeSave(state)});
  await page.goto('/?skip-login=1&tavern-preview=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:40000});
  const open=page.locator('#field-hud-nav [data-action="open-tavern"]');
  await open.click();
  const room=page.frameLocator('#tavern-map iframe'),canvas=room.locator('#canvas');
  const picker=page.locator('#tavern-control');
  await expect(canvas).toHaveAttribute('data-painted','2',{timeout:25000});
  await expect(canvas).toHaveAttribute('data-camera-angle','29');
  await expect(canvas).toHaveAttribute('data-native-accessories',/guest-2:halo/);
  await expect(page.locator('.chat-box')).toBeHidden();
  // Tap the second sitter rather than using the roster selector.
  const box=await canvas.boundingBox();
  await canvas.click({position:{x:box.width*(width===390 ? .65 : .572),y:box.height*(width===390 ? .45 : .42)}});
  await expect(picker).toHaveValue('guest-2');
  await expect(canvas).toHaveAttribute('data-active-seat','table-a-2');
  const view=name=>room.getByRole('button',{name,exact:true}).click();
  await view('Close up');
  await expect(canvas).toHaveAttribute('data-camera-angle','22');
  await view('Outfit');
  await expect(canvas).toHaveAttribute('data-camera-angle','21');
  await expect(canvas).toHaveAttribute('data-preview-outfit','priest:f');
  await expect(canvas).toHaveAttribute('data-preview-accessories','halo');
  await view('Turn left');
  await expect(canvas).toHaveAttribute('data-direction','7');
  await view('Turn right');
  await expect(canvas).toHaveAttribute('data-direction','0');
  await page.locator('[data-tavern-wardrobe]').click();
  await expect(page.getByRole('dialog',{name:'Wardrobe'}).getByRole('combobox',{name:'Adventurer',exact:true})).toHaveValue(state.characters[1].id);
  await page.locator('#modal-close').click();
  await view('Hall');
  await expect(canvas).toHaveAttribute('data-active-seat','table-a-2');
  await expect(room.getByRole('button',{name:'Classic',exact:true})).toHaveCount(0);
  await expect(canvas).toHaveAttribute('data-camera-angle','29');
  await expect(canvas).toHaveAttribute('data-controlled-name','Iris');
  await page.locator('[data-tavern-exit]').click();
  await expect(page.locator('#tavern-map iframe')).toHaveCount(0);
  await expect(open).toBeVisible();
  expect(errors).toEqual([]);
});

test('Hearth Hall seats 24 guests and pans independently from walking',async({page})=>{
  test.setTimeout(60000);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/assets/tavern-37ce29448945/map-v1.html?hall=0');
  const c=page.locator('#canvas');
  await expect(c).toHaveAttribute('data-seats','25',{timeout:20000});
  await expect(page.getByRole('button',{name:'Classic',exact:true})).toHaveCount(0);
  await page.evaluate(()=>window.tavern.setRoster(Array.from({length:24},(_,i)=>({
    id:'rest-'+i,name:'Guest '+i,job:['knight','mage','priest','assassin'][i%4],sex:i%2?'m':'f'
  }))));
  await expect(c).toHaveAttribute('data-occupied','24');
  await expect(c).toHaveAttribute('data-painted','24',{timeout:15000});
  await expect(page.locator('#seats option:enabled')).toHaveCount(1);
  await expect(page.locator('#seats option:enabled')).toHaveAttribute('value','bar-2');
  await page.evaluate(()=>window.tavern.selectControl('rest-0'));
  await expect(c).toHaveAttribute('data-active-seat','table-a-1');
  await page.setViewportSize({width:390,height:660});
  await expect.poll(()=>c.evaluate(el=>el.width)).toBe(390);
  const home='130.00,171.46';
  await expect(c).toHaveAttribute('data-camera-center',home);
  await page.mouse.move(330,490);
  await page.mouse.down();
  await page.mouse.move(64,490,{steps:3});
  await page.mouse.up();
  await expect(c).not.toHaveAttribute('data-camera-center',home);
  await expect(c).toHaveAttribute('data-active-seat','table-a-1');
  await page.getByRole('button',{name:'Hall',exact:true}).click();
  // JPEG bytes can differ across equivalent WebKit frames while assets are
  // decoding. Compare the camera coordinates and the unchanged seat instead.
  await expect(c).toHaveAttribute('data-camera-center',home);
  await expect(c).toHaveAttribute('data-active-seat','table-a-1');
});
