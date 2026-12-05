import {test,expect} from '@playwright/test';
import {ATLAS_REGIONS} from '../../src/atlas.js';
import {mkdtempSync,mkdirSync,writeFileSync,copyFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';

let root, folder;
test.beforeAll(()=>{
  root=mkdtempSync(join(tmpdir(),'rt-music-browser-'));folder=join(root,'Data');
  mkdirSync(join(folder,'data'),{recursive:true});mkdirSync(join(folder,'bgm'));
  writeFileSync(join(folder,'data','audio.txt'),'map prt_fild08 12.mp3\nmap prt_sewb1 19.mp3\nmap prt_maze03 16.mp3\nmap prontera 08.mp3\n');
  const tone=fileURLToPath(new URL('./fixtures/bgm-test-tone.mp3',import.meta.url));
  for(const id of ['01','08','12','16','19'])copyFileSync(tone,join(folder,'bgm',id+'.mp3'));
});
test.afterAll(()=>rmSync(root,{force:true,recursive:true}));
async function chooseMap(page,id){
  const region=ATLAS_REGIONS.find(r=>r.destinations.some(m=>m.id===id));
  const trigger=page.locator(`[data-map-region="${region.id}"]`);
  if(await trigger.getAttribute('aria-expanded')!=='true')await trigger.click();
  const destination=page.locator(`#map-destinations [data-map="${id}"]`);
  const group=destination.locator('xpath=ancestor::details');
  if(await group.count()&&await group.getAttribute('open')===null)await group.locator('summary').click();
  await destination.click();
}
async function observeMedia(page){
  await page.addInitScript(()=>{
    window.musicStarts=[];
    const native=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      const result=native.call(this);
      if(this.src.startsWith('blob:'))result.then(()=>window.musicStarts.push(this.src),()=>{});
      return result;
    };
  });
}
test('offline HTML takes the local folder, plays a town track, then selects a boss-map track',async({page})=>{
  const preview=join(root,'preview.html');
  execFileSync(process.execPath,['tools/map-music/standalone.mjs',preview]);
  await observeMedia(page);
  const faults=[], external=[];
  page.on('pageerror',e=>faults.push(e.message));
  page.on('request',r=>{if(/^https?:/i.test(r.url()))external.push(r.url());});
  await page.goto(pathToFileURL(preview).href);
  await page.locator('[data-bgm-files]').setInputFiles(folder);
  await expect(page.locator('#destination')).toHaveValue('login-title');
  await expect(page.locator('[data-bgm-status]')).toContainText('Title · Login screen');
  await page.locator('#destination').selectOption('prontera');
  const status=page.locator('[data-bgm-status]');
  await expect(status).toContainText('Theme of Prontera');
  await page.locator('[data-bgm-play]').click();
  await expect.poll(()=>page.evaluate(()=>musicStarts.length)).toBe(1);
  await page.locator('#destination').selectOption('arena');
  await expect(status).toContainText('Labyrinth');
  await expect.poll(()=>page.evaluate(()=>musicStarts.length)).toBe(2);
  await page.locator('[data-bgm-mode]').selectOption('playlist');
  await page.locator('[data-bgm-track]').selectOption('19');
  await expect(status).toContainText('Track 19');
  expect(external).toEqual([]);expect(faults).toEqual([]);
});


test('online music is visible and playable directly from the main HUD, with no file picker',async({page},testInfo)=>{
  test.setTimeout(55000);
  await page.setViewportSize({width:390,height:844});
  const faults=[], media=[];page.on('pageerror',e=>faults.push(e.message));
  page.on('request',r=>{if(r.url().includes('/assets/bgm/tracks/'))media.push(r.url());});
  await page.addInitScript(()=>{
    window.onlineMusic=[];
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      const result=play.call(this), path=new URL(this.src,location.href).pathname;
      if(path.startsWith('/assets/bgm/tracks/'))result.then(()=>onlineMusic.push(path),()=>{});
      return result;
    };
  });
  await page.goto('/?auth-preview=1');
  const dock=page.locator('#map-music');
  await expect(page.locator('#login-music-host #map-music')).toBeVisible();
  await expect(dock.locator('[data-bgm-quick]')).toBeEnabled();
  expect(media).toHaveLength(0);
  await dock.getByRole('button',{name:'Play music',exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>onlineMusic.length)).toBe(1);
  await expect.poll(()=>page.evaluate(()=>onlineMusic[0])).toMatch(/\/1-/);
  await page.locator('[data-login-skip]').click();
  await expect(page.locator('#login-screen')).toBeHidden();
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect.poll(()=>page.evaluate(()=>onlineMusic.at(-1))).toMatch(/\/12-/);
  const toggle=page.locator('.topbar #map-music').getByRole('button',{name:'Music player',exact:true});
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(dock.locator('[data-bgm-title]')).toHaveText('Streamside');
  await expect(dock.locator('[data-bgm-status]')).toHaveText('Playing online');
  expect(await dock.locator('input[type=file]').count()).toBe(0);
  await expect(dock).not.toContainText(/folder/i);
  const rect=await dock.locator('[data-bgm-panel]').boundingBox();
  expect(rect.x).toBeGreaterThanOrEqual(0);expect(rect.x+rect.width).toBeLessThanOrEqual(390);
  await page.screenshot({path:testInfo.outputPath('music-mobile-dark.png')});
  const dockBounds=await dock.boundingBox();expect(dockBounds.x+dockBounds.width).toBeLessThanOrEqual(390);
  const settings=await page.locator('#settings-button').boundingBox();expect(settings.x+settings.width).toBeLessThanOrEqual(390);
  await dock.getByRole('slider',{name:'Music volume'}).fill('41');
  await expect(dock.locator('[data-bgm-percent]')).toHaveText('41%');
  await dock.getByRole('combobox',{name:'Playback mode'}).selectOption('playlist');
  await dock.getByRole('combobox',{name:'Playlist track'}).selectOption('16');
  await expect.poll(()=>page.evaluate(()=>onlineMusic.at(-1))).toMatch(/\/16-/);
  await dock.getByRole('button',{name:'Next track'}).click();
  await expect.poll(()=>page.evaluate(()=>onlineMusic.at(-1))).toMatch(/\/17-/);
  await dock.getByRole('combobox',{name:'Playback mode'}).selectOption('map');
  await expect.poll(()=>page.evaluate(()=>onlineMusic.at(-1))).toMatch(/\/12-/);
  await dock.getByRole('button',{name:'Close music player'}).click();
  // Music must not leak the next destination while its scenery is still blocked.
  let reveal;
  const gate=new Promise(resolve=>{reveal=resolve;});
  await page.route('**/imported-maps/prontera-culvert/scene.json',async route=>{await gate;await route.continue();});
  try{
    await chooseMap(page,'prontera-culvert');
    await expect(page.locator('#map-transition')).toBeVisible();
    expect(await page.evaluate(()=>onlineMusic.at(-1))).toMatch(/\/12-/);
  }finally{reveal();}
  await expect.poll(()=>page.evaluate(()=>onlineMusic.at(-1))).toMatch(/\/19-/);
  await dock.getByRole('button',{name:'Pause music',exact:true}).click();
  await expect(dock.getByRole('button',{name:'Play music',exact:true})).toBeEnabled();
  expect(faults).toEqual([]);
  await page.setViewportSize({width:320,height:780});
  const compactBounds=await toggle.boundingBox();
  expect(compactBounds.x+compactBounds.width).toBeLessThanOrEqual(320);
  await toggle.click();
  await expect(dock.locator('[data-bgm-play]')).toBeEnabled();
});
test('desktop HUD is visible immediately without signing in, and closes with the field keyboard',async({page},testInfo)=>{
  await page.setViewportSize({width:1100,height:760});
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  const dock=page.locator('.topbar #map-music'), toggle=dock.getByRole('button',{name:'Music player',exact:true});
  await expect(toggle).toBeVisible();
  await toggle.focus();await page.keyboard.press('Enter');
  const panel=dock.locator('[data-bgm-panel]');
  await expect(panel).toBeVisible();await expect(dock.getByRole('button',{name:'Close music player'})).toBeFocused();
  await page.screenshot({path:testInfo.outputPath('music-desktop-dark.png')});
  await page.keyboard.press('Escape');await expect(panel).toBeHidden();await expect(toggle).toBeFocused();
  await page.locator('#theme-toggle').click();
  await toggle.click();await expect(panel).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await page.screenshot({path:testInfo.outputPath('music-desktop-light.png')});
});
