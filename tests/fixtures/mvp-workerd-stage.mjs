import {fileURLToPath} from 'node:url';
import {mkdtempSync,mkdirSync,readdirSync,readFileSync,writeFileSync,copyFileSync,rmSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const defaultRoot=new URL('../../',import.meta.url);
export function stageSoloWorker(root=defaultRoot){
 const stage=mkdtempSync(join(tmpdir(),'rt-solo-release-'));
 const cloud=new URL('cloudflare/',root);
 try{
  if(process.env.RT_SOLO_WORKER_BUNDLE){
   const opts={compatibilityDate:'2026-01-01',modules:[
     {type:'ESModule',path:'entry.mjs',contents:readFileSync(process.env.RT_SOLO_WORKER_BUNDLE,'utf8')}
    ],d1Databases:{DB:'mvp-replay-only'},d1Persist:join(stage,'d1'),bindings:{}};
   return {stage,opts,cloud};
  }
 // Test-only packaging: Miniflare's unbundled loader cannot infer JSON
 // imports. Wrap their literal bytes as ESM without changing combat logic.

  const src=fileURLToPath(new URL('src/',root));
  mkdirSync(join(stage,'src'));
  mkdirSync(join(stage,'tests','fixtures'),{recursive:true});
  function stageSources(source,dest,depth=0){
   if(depth>4)throw Error('Unexpected nested source fixture path');
   for(const n of readdirSync(source)){
    const input=join(source,n),output=join(dest,n);
    if(statSync(input).isDirectory()){mkdirSync(output);stageSources(input,output,depth+1);continue;}
   if(n.endsWith('.json')){
    const raw=readFileSync(input,'utf8');
    JSON.parse(raw);
    writeFileSync(output+'.mjs','export default '+raw+';');
   } else if(n.endsWith('.js')){
    const raw=readFileSync(input,'utf8');
    const converted=raw.replace(/(['"])([^'"\n]+\.json)\1\s+with\s*\{\s*type\s*:\s*['"]json['"]\s*\}/g,(_all,quote,name)=>quote+name+'.mjs'+quote);
    const dynamic=converted.replace("import('./outfit-dye-tables.json',{with:{type:'json'}})","import('./outfit-dye-tables.json.mjs')");
    writeFileSync(output,dynamic);
   }
  }
  }
  stageSources(src,join(stage,'src'));
  mkdirSync(join(stage,'cloudflare'));
  for(const file of readdirSync(cloud).filter(n=>n.endsWith('.js')))copyFileSync(new URL(file,cloud),join(stage,'cloudflare',file));
  for(const sub of ['solo-mvp','tower']){
   const dest=join(stage,'cloudflare',sub);
   mkdirSync(dest);
   for(const file of readdirSync(new URL(sub+'/',cloud)).filter(n=>n.endsWith('.js')))
    copyFileSync(new URL(sub+'/'+file,cloud),join(dest,file));
  }
  const opts={compatibilityDate:'2026-01-01',modules:true,
   scriptPath:join(stage,'cloudflare','entry.js'),
   modulesRoot:stage,modulesRules:[{type:'ESModule',include:['**/*.js','**/*.mjs'],fallthrough:true}],
   d1Databases:{DB:'mvp-replay-only'},d1Persist:join(stage,'d1'),bindings:{}};
  return {stage,opts,cloud};
 }catch(e){rmSync(stage,{recursive:true,force:true});throw e;}
}
