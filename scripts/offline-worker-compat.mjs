import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,join,posix,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const ENTRY='offline-worker.js';
const jsonSpecifier=/(['"])(\.{1,2}\/[^'"\r\n]+\.json)\1\s+with\s*\{\s*type\s*:\s*['"]json['"]\s*\}/g;
const dynamicJson=/import\(\s*(['"])(\.{1,2}\/[^'"\r\n]+\.json)\1\s*,\s*\{\s*with\s*:\s*\{\s*type\s*:\s*['"]json['"]\s*\}\s*\}\s*\)/g;
const relativeSpecifier=/\b(?:from\s+|import\s*\(\s*|import\s+)(['"])(\.{1,2}\/[^'"\r\n]+)\1/g;

// WebKit can reject JSON modules in Workers served with nosniff. Mirror only
// the worker's dependency graph and expose the same JSON as ordinary JS files.
export async function offlineWorkerCompatFiles(sourceDirectory){
 const root=resolve(sourceDirectory),files=new Map(),pending=[ENTRY];
 while(pending.length){
  const name=pending.pop();
  if(files.has(name))continue;
  if(!/^[\w./-]+\.js$/.test(name)||name.split('/').some(part=>part.startsWith('.')))
   throw new Error('Unexpected offline worker dependency: '+name);
  const isJson=name.endsWith('.json.js'),input=resolve(root,isJson?name.slice(0,-3):name);
  if(!input.startsWith(root+sep))throw new Error('Offline worker dependency outside source');
  const original=await readFile(input,'utf8');
  if(isJson){
   JSON.parse(original);
   files.set(name,'export default JSON.parse('+JSON.stringify(original)+');\n');
   continue;
  }
  const text=original.replace(jsonSpecifier,(_whole,quote,url)=>quote+url+'.js'+quote)
   .replace(dynamicJson,(_whole,quote,url)=>'import('+quote+url+'.js'+quote+')');
  files.set(name,text);
  for(const [,,url] of text.matchAll(relativeSpecifier))
   pending.push(posix.normalize(posix.join(posix.dirname(name),url)));
 }
 return files;
}
export async function buildOfflineWorkerCompat(sourceDirectory,outputDirectory){
 const files=await offlineWorkerCompatFiles(sourceDirectory);
 for(const [name,source] of files){
  const file=join(outputDirectory,name);
  await mkdir(dirname(file),{recursive:true});
  await writeFile(file,source);
 }
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const sourceDirectory=fileURLToPath(new URL('../src/',import.meta.url));
 await buildOfflineWorkerCompat(sourceDirectory,join(sourceDirectory,'farm-worker-compat'));
}
