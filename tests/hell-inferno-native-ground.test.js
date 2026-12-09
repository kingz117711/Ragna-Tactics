import test from 'node:test';
import {strict as a} from 'node:assert';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {nativeHellGroundIndex,paintNativeHellGround} from '../src/hell-inferno-native-ground.js';
import {createRenewalCombatReplay} from '../src/skill-review-renewal-combat.js';
import {fieldRenewalFrame} from '../src/renewal-field-fx.js';

test('archived Hell Inferno ground component uses its source cadence within the existing field window',()=>{
 const r=createRenewalCombatReplay('wl_hell_inferno');
 const events=r.events.filter(v=>v.renewalFxId==='wl_hell_inferno');
 a.equal(events.length,1);
 const f=fieldRenewalFrame(events[0],o=>({x:o.x*4,y:o.y*4}),.64,.65);
 a.equal(nativeHellGroundIndex(f.clock),6);
 a.equal(nativeHellGroundIndex(.83,{reduced:true}),5);
 a.equal(nativeHellGroundIndex(.95),-1);
 a.equal(nativeHellGroundIndex(-.1),-1);
 a.notDeepEqual(f.path.point,f.path.from,'overlay follows committed target, not caster');
 const file=new URL('../public/assets/renewal-native/hell-inferno-ground.webp',import.meta.url);
 const meta=JSON.parse(readFileSync(new URL('../public/assets/renewal-native/hell-inferno-ground.json',import.meta.url),'utf8'));
 a.equal(meta.textures.length,25);
 a.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),meta.atlasSha256);
});

test('missing or incorrect assets do not displace the existing effect and Canvas state restores',()=>{
 const calls=[];
 const c={globalAlpha:1,save:()=>calls.push('save'),restore:()=>calls.push('restore'),drawImage:(_,...args)=>calls.push([c.globalCompositeOperation,c.globalAlpha,...args])};
 const target={x:200,y:160}, image={naturalWidth:900,naturalHeight:750};
 a.equal(paintNativeHellGround(c,null,target,.6),false);
 a.equal(paintNativeHellGround(c,{naturalWidth:1,naturalHeight:1},target,.6),false);
 a.equal(paintNativeHellGround(c,image,target,.95),false);
 a.equal(paintNativeHellGround(c,image,target,.6),true);
 a.deepEqual(calls,['save',['lighter',.38,180,150,180,150,140,110,120,100],'restore']);
});
