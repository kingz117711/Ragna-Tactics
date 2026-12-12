// Exercise the exported site rather than the development server's asset routing.
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import assert from 'node:assert/strict';
import { chromium, webkit } from '@playwright/test';
const engine = process.env.PLAYWRIGHT_BUILD_BROWSER || 'chromium';
if (engine !== 'chromium' && engine !== 'webkit') throw new Error('Invalid PLAYWRIGHT_BUILD_BROWSER');
const executablePath = process.env.PLAYWRIGHT_BUILD_EXECUTABLE_PATH ||
  (engine === 'chromium' ? process.env.PLAYWRIGHT_CHROMIUM_PATH : undefined);
const root = resolve('dist');
const files = await readdir(root);
assert.deepEqual(files.sort(), ['ASSET-CREDITS.md','_headers','assets','docs','index.html','licenses','map-music.json','release.json','release-refresh.json','src'].sort());
assert.ok((await readFile(resolve(root,'_headers'),'utf8')).includes('Content-Security-Policy'));
assert.ok((await readdir(resolve(root,'licenses'))).includes('rathena-GPL-3.0.txt'));
assert.ok((await readFile(resolve(root,'docs/RENEWAL-SYSTEM.md'),'utf8')).includes('iRO Renewal'));
const music=JSON.parse(await readFile(resolve(root,'map-music.json'),'utf8'));
assert.equal(music.version,1);
assert.ok(music.tracks.length>0 && music.tracks.every(track=>track.url.startsWith('/assets/bgm/tracks/')));
const release=JSON.parse(await readFile(resolve(root,'release.json'),'utf8'));
assert.match(release.revision,/^[a-f0-9]{12,64}$/);
assert.deepEqual(JSON.parse(await readFile(resolve(root,'release-refresh.json'),'utf8')),release);
assert.ok((await readFile(resolve(root,'index.html'),'utf8')).includes('name="ragna-release" content="'+release.revision+'"'));
assert.match(await readFile(resolve(root,'_headers'),'utf8'),/\/release-refresh\.json\s+Cache-Control: no-store\s+Clear-Site-Data: "cache"/);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    const path = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!path.startsWith(root + sep)) throw new Error('Outside build');
    const bytes = await readFile(path); res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'text/plain' }); res.end(bytes);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await (engine === 'webkit' ? webkit : chromium).launch({executablePath});
  const mobile=engine==='webkit';
  const page = await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},deviceScaleFactor:mobile?2:1});
  // Render the first frame without waiting for a browser resize callback.
  // This also models slow or unavailable ResizeObserver delivery on devices.
  await page.addInitScript(()=>Object.defineProperty(globalThis,'ResizeObserver',{value:undefined,configurable:true}));
  const failures = []; page.on('pageerror', e => failures.push(e.stack ?? e.message)); page.on('response', r => { if (r.status() >= 400) failures.push(`${r.status()} ${r.url()}`); });
  await page.goto(`http://127.0.0.1:${server.address().port}/?skip-login=1`);
  await page.waitForFunction(() => document.getElementById('loading').hidden);
  assert.equal(await page.locator('.character-card').count(), 2);
  await page.waitForFunction(()=>{
    const c=document.querySelector('#battlefield'),r=c?.getBoundingClientRect();
    if(!r?.width||!r.height)return false;
    const dpr=Math.min(devicePixelRatio||1,2);
    return c.width===Math.round(r.width*dpr)&&c.height===Math.round(r.height*dpr);
  },{},{timeout:15_000});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.deepEqual(failures, []);
  await page.screenshot({path:'artifacts/foundation-built-'+engine+'.png',fullPage:true});
  console.log(engine+': static build boots with two Novices and a correctly sized field before a resize callback.');
} finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
