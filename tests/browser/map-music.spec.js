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
test('game BGM waits until the selected map is revealed before switching tracks',async({page})=>{
  test.setTimeout(55000);
  await page.setViewportSize({width:390,height:844});
  await observeMedia(page);
  const faults=[];page.on('pageerror',e=>faults.push(e.message));
  await page.goto('/?auth-preview=1');
  await expect(page.locator('#login-screen')).toBeVisible();
  await page.getByRole('button',{name:'Music player',exact:true}).click();
  await page.locator('[data-bgm-files]').setInputFiles(folder);
  const status=page.locator('[data-bgm-status]');
  await expect(status).toContainText('Title · Login screen');
  expect(await page.evaluate(()=>musicStarts.length)).toBe(0);
  await page.locator('[data-bgm-play]').click();
  await expect.poll(()=>page.evaluate(()=>musicStarts.length)).toBe(1);
  await page.getByRole('button',{name:'Close music player'}).click();
  await page.locator('[data-login-skip]').click();
  await expect(page.locator('#login-screen')).toBeHidden();
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect.poll(()=>page.evaluate(()=>musicStarts.length)).toBe(2);
  await page.getByRole('button',{name:'Music player',exact:true}).click();
  await expect(status).toContainText('Track 12');
  await page.getByRole('button',{name:'Close music player'}).click();
  let resume;
  const gate=new Promise(r=>{resume=r;});
  await page.route('**/imported-maps/prontera-culvert/scene.json',async route=>{await gate;await route.continue();});
  try{
    await chooseMap(page,'prontera-culvert');
    await expect(page.locator('#map-transition')).toBeVisible();
    expect(await page.evaluate(()=>musicStarts.length)).toBe(2);
    resume();
    await expect(page.locator('#map-transition')).toBeHidden({timeout:20000});
    await expect.poll(()=>page.evaluate(()=>musicStarts.length)).toBe(3);
    await page.getByRole('button',{name:'Music player',exact:true}).click();
    await expect(status).toContainText('Track 19');
    expect(await status.evaluate(node=>{
      const box=node.parentElement.getBoundingClientRect();return box.left>=0&&box.right<=innerWidth;
    })).toBe(true);
    expect(faults).toEqual([]);
  }finally{resume();}
});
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

test('mobile app streams Title then map tracks without a local folder',async({page})=>{
  test.setTimeout(55000);
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>{
    window.hostedStarts=[];
    const native=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      const result=native.call(this);
      if(this.src.includes('/assets/bgm/tracks/'))result.then(()=>window.hostedStarts.push(new URL(this.src).pathname.split('/').at(-1)),()=>{});
      return result;
    };
  });
  const faults=[], mediaRequests=[];page.on('pageerror',e=>faults.push(e.message));
  page.on('request',r=>{if(r.url().includes('/assets/bgm/tracks/'))mediaRequests.push(r.url());});
  await page.route('**/map-music.json',route=>route.fulfill({json:{
    version:1,tracks:[1,12,19].map(id=>({id,url:'/assets/bgm/tracks/'+id+'.mp3'})),
    maps:{prt_fild08:12,prt_sewb1:19},
  }}));
  const tone=fileURLToPath(new URL('./fixtures/bgm-test-tone.mp3',import.meta.url));
  await page.route('**/assets/bgm/tracks/*.mp3',route=>route.fulfill({path:tone,contentType:'audio/mpeg'}));
  await page.goto('/?auth-preview=1');
  await page.getByRole('button',{name:'Music player',exact:true}).click();
  const status=page.locator('[data-bgm-status]');
  await expect(status).toContainText('Title · Login screen');
  await expect(page.locator('[data-bgm-source]')).toContainText('Streaming online');
  expect(mediaRequests).toHaveLength(0);
  await page.locator('[data-bgm-play]').click();
  await expect.poll(()=>page.evaluate(()=>hostedStarts)).toEqual(['1.mp3']);
  await page.getByRole('button',{name:'Close music player'}).click();
  await page.locator('[data-login-skip]').click();
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect.poll(()=>page.evaluate(()=>hostedStarts)).toEqual(['1.mp3','12.mp3']);
  await chooseMap(page,'prontera-culvert');
  await expect.poll(()=>page.evaluate(()=>hostedStarts)).toEqual(['1.mp3','12.mp3','19.mp3']);
  await page.getByRole('button',{name:'Music player',exact:true}).click();
  await expect(status).toContainText('Track 19');
  await page.locator('[data-bgm-play]').click();
  await expect(page.locator('[data-bgm-play]')).toHaveText('Play');
  await page.locator('[data-bgm-files]').setInputFiles(folder);
  await expect(page.locator('[data-bgm-online]')).toBeVisible();
  await expect(page.locator('[data-bgm-source]')).toContainText('Local files');
  await page.locator('[data-bgm-online]').click();
  await expect(page.locator('[data-bgm-source]')).toContainText('Streaming online');
  expect(faults).toEqual([]);
});
