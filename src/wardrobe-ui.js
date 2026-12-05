import {COSTUME_COLLECTION,costumeReference,costumeSlotText} from './costume-collection.js';
import {wardrobeTile,hairSwatch,outfitSwatch,wireWardrobeTiles} from './wardrobe-picker.js';
import {hairStylesFor,hairDyesFor,ORIGINAL_HAIR,FREE_ACCESSORIES,accessoryAppearance,accessoryLayerIds,hairAppearance,hairLayerId,supportsWardrobe,supportsWardrobeAccessories} from './wardrobe.js';
import {OUTFIT_DYES,outfitDye,supportsOutfitDye,loadOutfitDyes} from './outfit-dyes.js';
const text = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const opts = (list,label)=>list.map((v,i)=>'<option value="'+text(v)+'">'+text(label(v,i))+'</option>').join('');
import {CUSTOM_HAIR_DYES} from './tactics-hair-dyes.js';
const HAIR_COLOURS=Object.assign(
  ['Original colour','Honey Blonde','Dusty Mauve','Chestnut','Leaf Green','Periwinkle','Pearl','Cocoa','Coral'],
  Object.fromEntries(CUSTOM_HAIR_DYES),
);
export function wardrobeMarkup(characters) {
 return '<div id="camp-wardrobe" class="camp-wardrobe"><p class="wardrobe-intro">Try a new look on any adventurer. Hair, outfit dyes and fitted accessories are free and never change combat stats.</p>'+
  '<div class="wardrobe-layout"><div class="wardrobe-stage"><strong data-look-name></strong>'+
  '<canvas width="320" height="290" aria-label="Live character appearance preview" role="img"></canvas>'+
  '<div class="wardrobe-camera"><button type="button" data-turn="-1" aria-label="Turn character left">&lsaquo;</button>'+
  '<select data-pose aria-label="Preview pose"><option value="idle">Stand</option><option value="walk">Walk</option><option value="attack">Attack</option></select>'+
  '<button type="button" data-turn="1" aria-label="Turn character right">&rsaquo;</button></div></div>'+
  '<div class="wardrobe-options"><label>Adventurer<select data-look-character>'+opts(characters.map(c=>c.id),id=>characters.find(c=>c.id===id).name)+'</select></label>'+
  '<fieldset data-look-fields><legend>Hair</legend>'+
  '<div class="wardrobe-picker-label">Hairstyle <output data-picker-style-name></output></div><select hidden data-hair-style></select><div class="wardrobe-grid" data-style-grid></div>'+
  '<div class="wardrobe-picker-label">Hair dye <output data-picker-dye-name></output></div><select hidden data-hair-dye></select><div class="wardrobe-grid" data-dye-grid></div>'+
  '</fieldset><fieldset data-outfit-fields hidden><legend>Outfit <small>Free</small></legend>'+
  '<select hidden data-outfit-dye>'+opts(OUTFIT_DYES.map(([id])=>id),id=>OUTFIT_DYES.find(row=>row[0]===id)[1])+'</select><output class="wardrobe-picker-label" data-picker-outfit-name></output><div class="wardrobe-grid" data-outfit-grid></div>'+
  '</fieldset><fieldset data-look-accessories><legend>Accessories <small>Free</small></legend>'+
  '<div class="wardrobe-slot-tabs" role="group" aria-label="Accessory slot">'+Object.keys(FREE_ACCESSORIES).map(slot=>'<button type="button" data-wardrobe-slot="'+slot+'" aria-pressed="'+(slot==='Head')+'">'+slot+'</button>').join('')+'</div>'+
  Object.entries(FREE_ACCESSORIES).map(([slot,items])=>'<select hidden data-look-piece="'+slot+'" aria-label="'+slot+' accessory">'+opts(['none',...Object.keys(items)],key=>items[key]??'None')+'</select>').join('')+
  '<div class="wardrobe-picker-label"><output data-picker-piece-name></output></div><div class="wardrobe-grid" data-piece-grid></div><a data-piece-reference hidden target="_blank" rel="noopener noreferrer">View original preview</a>'+
  '</fieldset><p data-look-status class="wardrobe-note" role="status"></p><button type="button" data-look-retry hidden>Retry preview</button>'+
  '<div class="wardrobe-actions"><button type="button" data-look-reset>Reset preview</button><button type="button" class="primary" data-look-apply>Apply look</button></div></div></div></div>';
}
export function mountWardrobe(root,{characters,preferred,sprites,nativeFor,jobName,onApply}) {
 if(!root)return;
 const get=s=>root.querySelector(s), cv=get('canvas'), ctx=cv.getContext('2d');
 const roster=get('[data-look-character]'), style=get('[data-hair-style]'), dye=get('[data-hair-dye]');
 const pieces=[...root.querySelectorAll('[data-look-piece]')], apply=get('[data-look-apply]');
 const status=get('[data-look-status]'), outfit=get('[data-outfit-dye]'), retry=get('[data-look-retry]');
 let c, supported, layers, direction=0, stance='idle', sequence=0, time=performance.now(), dirty=true, last=-1;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const hair=()=>({hairStyle:Number(style.value),hairDye:Number(dye.value)});
 const choices=()=>Object.fromEntries(pieces.filter(e=>e.value!=='none').map(e=>[e.dataset.lookPiece,e.value]));
 const look=()=>{
   const job=nativeFor(c.job);
   return {...hair(),...(supportsWardrobeAccessories(job)?{accessories:choices()}:{}),
     ...(supportsOutfitDye(job)?{outfitDye:Number(outfit.value)}:{})};
 };
 let activeSlot='Head', referencePick=null;
 let chooseHair=()=>{},chooseDye=()=>{},chooseOutfit=()=>{},choosePiece=()=>{};
 const labelFor=select=>select.selectedOptions[0]?.textContent??'';
 const fields=()=>pieces.find(piece=>piece.dataset.lookPiece===activeSlot);
 const optionRows=select=>[...select.options].filter(o=>!o.hidden).map(o=>({value:o.value,label:o.textContent}));
 function syncPicker(){
  chooseHair(style.value);chooseDye(dye.value);chooseOutfit(outfit.value);choosePiece(referencePick?'ref-'+referencePick.id:fields().value);
  get('[data-picker-style-name]').textContent=labelFor(style);
  get('[data-picker-dye-name]').textContent=labelFor(dye);
  get('[data-picker-outfit-name]').textContent=labelFor(outfit);
  const reference=get('[data-piece-reference]');
  get('[data-picker-piece-name]').textContent=referencePick?referencePick.name+' · '+costumeSlotText(referencePick)+' · Preview only':labelFor(fields());
  reference.hidden=!referencePick;
  if(referencePick)reference.href=costumeReference(referencePick,nativeFor(c.job),c.sex);else reference.removeAttribute('href');
  refreshButton();
 }
 function initHair(){
  chooseHair=wireWardrobeTiles(get('[data-style-grid]'),optionRows(style).map(o=>({...o,tile:wardrobeTile('hair-'+c.sex+'-'+o.value+'-0'),alternate:'✦'})),{selected:style.value,legend:'Hairstyle',onPick:value=>{if(style.value!==value){style.value=value;style.onchange();}}});
 }
 function initDyes(){
  chooseDye=wireWardrobeTiles(get('[data-dye-grid]'),optionRows(dye).map(o=>({...o,colour:hairSwatch(Number(o.value))})),{selected:dye.value,legend:'Hair dye',onPick:value=>{if(dye.value!==value){dye.value=value;dye.onchange();}}});
 }
 function initPieces(){
  const field=fields();
  const picks=COSTUME_COLLECTION.filter(row=>row.slots.includes(activeSlot)&&!Object.hasOwn(FREE_ACCESSORIES[activeSlot],row.equippedKey??''));
  const rows=optionRows(field).map(o=>({...o,tile:wardrobeTile('piece-'+o.value+'-'+c.sex),empty:o.value==='none'}));
  rows.push(...picks.map(c=>({value:'ref-'+c.id,label:c.name+' · Preview only',reference:'https://www.divine-pride.net/img/items/collection/dpRO/'+c.id,pending:true})));
  choosePiece=wireWardrobeTiles(get('[data-piece-grid]'),rows,{selected:field.value,legend:activeSlot+' accessories',onPick:value=>{
    referencePick=picks.find(row=>'ref-'+row.id===value)??null;
    if(referencePick){syncPicker();return;}
    if(field.value!==value){field.value=value;field.onchange();}else syncPicker();
  }});
 }
 const tabButtons=[...root.querySelectorAll('[data-wardrobe-slot]')];
 for(const button of tabButtons)button.onclick=()=>{
  activeSlot=button.dataset.wardrobeSlot;referencePick=null;
  for(const tab of tabButtons)tab.setAttribute('aria-pressed',String(tab===button));
  initPieces();syncPicker();
 };
 chooseOutfit=wireWardrobeTiles(get('[data-outfit-grid]'),optionRows(outfit).map(o=>({...o,colour:outfitSwatch(Number(o.value))})),{selected:outfit.value,legend:'Outfit dye',onPick:value=>{if(outfit.value!==value){outfit.value=value;outfit.onchange();}}});
 const readyToApply=()=>supported&&!referencePick&&layers&&!c.mapId&&c.hp>0;
 function refreshButton(){apply.disabled=!readyToApply();}
 async function load() {
  const seq=++sequence;
  retry.hidden=true;
  if(!supported){
   layers=null;dirty=true;refreshButton();
   status.textContent='This outfit keeps its original look until its separate hair layers are ready.';
   return;
  }
  layers=null;refreshButton();
  status.textContent='Loading native sprite layers...';
  try {
   const hairKey=hairLayerId(c.sex,hair());
   const list=accessoryLayerIds(c.sex,{accessories:choices()});
   const piecesSupported=supportsWardrobeAccessories(nativeFor(c.job));
   const headPromise=piecesSupported?sprites.wardrobeLayer(hairKey,{retry:true}):sprites.expandedWardrobeLayer(hairKey,{retry:true});
   const [head,_,...accessories]=await Promise.all([headPromise,Number(outfit.value)&&supportsOutfitDye(nativeFor(c.job))?loadOutfitDyes():null,...list.map(id=>sprites.wardrobeLayer(id,{retry:true}))]);
   if(!root.isConnected||seq!==sequence)return;
   layers={head,accessories,hairKey};dirty=true;time=performance.now();
   status.textContent=c.hp<=0?'Preview only. Recover at Camp before applying a look.':c.mapId?'Preview only while deployed. Return to Camp to apply.':
     piecesSupported||supportsOutfitDye(nativeFor(c.job))?'Preview first, then save this free look.':'Hair is available. Accessories are not yet fitted for this outfit.';
   refreshButton();
  } catch {
   if(seq!==sequence||!root.isConnected)return;
   status.textContent='That look could not load. Your saved look is unchanged.';
   retry.hidden=false;
  }
 }
 function refreshHairDyes(preferred=Number(dye.value)){
  const choices=hairDyesFor(nativeFor(c.job),c.sex,Number(style.value));
  const exact=Number.isInteger(preferred)&&Object.hasOwn(HAIR_COLOURS,preferred);
  dye.innerHTML=opts(choices,v=>HAIR_COLOURS[v]);
  // A previously saved duplicate palette still retains its stable numeric ID.
  if(exact&&!choices.includes(preferred))dye.innerHTML+='<option value="'+preferred+'" hidden>'+text(HAIR_COLOURS[preferred])+'</option>';
  dye.value=String(exact?preferred:choices[0]);
 }
 function selectCharacter(){
  c=characters.find(u=>u.id===roster.value)??characters[0];
  if(!c)return;
  supported=supportsWardrobe(nativeFor(c.job));
  const current=hairAppearance(c.appearance);
  const styles=hairStylesFor(nativeFor(c.job),c.sex);
  style.innerHTML=opts(styles,id=>id===ORIGINAL_HAIR.hairStyle?'Original style':'Style '+id);
  style.value=String(styles.includes(current.hairStyle)?current.hairStyle:styles[0]);
  refreshHairDyes(current.hairDye);
  const job=nativeFor(c.job), canDye=supportsOutfitDye(job);
  get('[data-outfit-fields]').hidden=!canDye;
  outfit.disabled=!canDye;outfit.value=String(outfitDye(c.appearance,job));
  const savedPieces=supportsWardrobeAccessories(nativeFor(c.job))?accessoryAppearance(c.appearance):{};
  for(const select of pieces)select.value=savedPieces[select.dataset.lookPiece]??'none';
  get('[data-look-fields]').disabled=!supported;
  get('[data-look-accessories]').disabled=!supportsWardrobeAccessories(nativeFor(c.job));
  get('[data-look-name]').textContent=c.name+' / '+jobName(c.job);
  referencePick=null;initHair();initDyes();initPieces();syncPicker();dirty=true;void load();
 }
 roster.value=characters.some(x=>x.id===preferred)?preferred:characters[0]?.id;
 roster.onchange=selectCharacter;
 retry.onclick=()=>void load();
 outfit.onchange=()=>{syncPicker();void load();};
 style.onchange=()=>{refreshHairDyes();initDyes();syncPicker();void load();};
 for(const field of [dye,...pieces])field.onchange=()=>{syncPicker();void load();};
 for(const btn of root.querySelectorAll('[data-turn]'))btn.onclick=()=>{direction=(direction+Number(btn.dataset.turn)+8)%8;dirty=true;};
 get('[data-pose]').onchange=e=>{stance=e.target.value;time=performance.now();dirty=true;};
 get('[data-look-reset]').onclick=()=>{
  style.value=ORIGINAL_HAIR.hairStyle;refreshHairDyes(ORIGINAL_HAIR.hairDye);outfit.value='0';
  referencePick=null;
  for(const select of pieces)select.value='none';
  initDyes();syncPicker();void load();
 };
 apply.onclick=()=>{
  if(!readyToApply())return;
  if(onApply(c.id,look()))status.textContent='Look saved for '+c.name+'.';
 };
 function paint(now) {
  if(!root.isConnected)return;
  if(c&&(dirty||(!reduced.matches&&now-last>64))){
   dirty=false;last=now;
   ctx.clearRect(0,0,cv.width,cv.height);
   ctx.save();ctx.translate(160,210);
   // The animation frame timestamp can precede an input handler or a layer's load callback.
   const ms=reduced.matches?0:Math.max(0,now-time)%(stance==='attack'?1600:4800);
   sprites.hero(ctx,c,ms,stance,direction,2,layers?{...layers,outfitDye:Number(outfit.value)}:null);
   ctx.restore();
  }
  requestAnimationFrame(paint);
 }
 selectCharacter();requestAnimationFrame(paint);
}
