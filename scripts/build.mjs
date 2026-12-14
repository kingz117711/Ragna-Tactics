import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildOfflineWorkerCompat } from './offline-worker-compat.mjs';
import { prepareTavern, TAVERN_ROOM_ASSET } from './tavern-overflow.mjs';
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const output = resolve(root, 'dist');
if (output !== root + sep + 'dist') throw new Error('Refusing to clean a path outside the project build directory.');
await rm(output, { recursive: true, force: true });
await mkdir(output);
const commit = process.env.CF_PAGES_COMMIT_SHA || '';
const revision = /^[a-f0-9]{12,64}$/.test(commit) ? commit : randomBytes(16).toString('hex');
const template = await readFile(resolve(root, 'index.html'), 'utf8');
if(!template.includes('__RAGNA_RELEASE__'))throw new Error('Missing release marker in index.html.');
await writeFile(resolve(output, 'index.html'), template.replace('__RAGNA_RELEASE__',revision));
for(const name of ['release.json','release-refresh.json']){
  await writeFile(resolve(output,name),JSON.stringify({revision})+'\n');
}
await cp(resolve(root, 'public/_headers'), resolve(output, '_headers'));
if(process.env.CF_PAGES_BRANCH==='tower-owner-pilot'){
  const {readFile,writeFile}=await import('node:fs/promises');
  const headers=resolve(output,'_headers');
  const text=await readFile(headers,'utf8');
  const worker='https://ragna-tactics-api.kingz117711.workers.dev';
  const sandbox='https://ragna-tactics-tower-pilot.kingz117711.workers.dev';
  await writeFile(headers,text.replace("connect-src 'self' "+worker,"connect-src 'self' "+sandbox));
}

await cp(resolve(root, 'public/map-music.json'), resolve(output, 'map-music.json'));
await cp(resolve(root, 'src'), resolve(output, 'src'), { recursive: true,
  filter: path => path!==resolve(root,'src/farm-worker-compat') });
await buildOfflineWorkerCompat(resolve(root,'src'),resolve(output,'src/farm-worker-compat'));
await cp(resolve(root, 'public/assets'), resolve(output, 'assets'), { recursive: true,
  filter: path => !/[\\/]world-art[\\/][^\\/]+[\\/](detail|ground\.webp|overview\.webp)$/.test(path) });
const roomFile = resolve(output, TAVERN_ROOM_ASSET);
await writeFile(roomFile, prepareTavern(await readFile(roomFile, 'utf8')));
await cp(resolve(root, 'ASSET-CREDITS.md'), resolve(output, 'ASSET-CREDITS.md'));
await cp(resolve(root, 'licenses'), resolve(output, 'licenses'), { recursive:true });
await mkdir(resolve(output,'docs'),{recursive:true});
await cp(resolve(root,'docs/RENEWAL-SYSTEM.md'),resolve(output,'docs/RENEWAL-SYSTEM.md'));
console.log('Built dist/: index, modules, local assets, asset credits, and third-party notices.');
