import atlas from './wardrobe-picker-atlas.json' with {type:'json'};
import {transformHairRgba} from './tactics-hair-dyes.js';

const HAIR=['#b68374','#d7ad60','#bd8997','#835d43','#769654','#969fc6','#cfc6bc','#5b3a32','#e19b8a'];
const OUTFIT={0:'#827f8d',1:'#983944/#c1a063',6:'#363344/#9a7f9e',8:'#373b46/#b8784f',9:'#326c6a/#b07658',10:'#34363e/#8c4357',110:'#44464b',11:'#555e69/#a2775b',12:'#8db5ca/#cab076',15:'#437768/#a47d58'};
export const wardrobeTile=(key)=>{
 const i=atlas.icons[key];if(!Number.isSafeInteger(i))return null;
 return {x:-(i%atlas.columns)*atlas.tile,y:-Math.floor(i/atlas.columns)*atlas.tile};
};
export const hairSwatch=id=>HAIR[id]??'#'+(transformHairRgba(0x808080ff,id)>>>8).toString(16).padStart(6,'0');
export const outfitSwatch=id=>OUTFIT[id]??OUTFIT[0];

export function wireWardrobeTiles(grid,options,{onPick,selected,legend}){
 grid.setAttribute('role','group');
 grid.setAttribute('aria-label',legend);
 grid.replaceChildren();
 for(const {value,label,tile,colour,reference,pending=false,empty=false,alternate='◇'} of options){
   const b=grid.ownerDocument.createElement('button');
   b.type='button';b.className='wardrobe-tile';b.dataset.value=String(value);
   b.title=label;if(pending)b.classList.add('wardrobe-tile-reference');b.setAttribute('aria-label',label);
   const picture=grid.ownerDocument.createElement('span');
   picture.className='wardrobe-tile-art';picture.setAttribute('aria-hidden','true');
   if(tile){
     picture.classList.add('wardrobe-tile-sprite');picture.style.backgroundPosition=tile.x+'px '+tile.y+'px';
   }else if(colour){
     picture.classList.add('wardrobe-tile-swatch');
     const [a,c]=colour.split('/');picture.style.background=c?'linear-gradient(135deg,'+a+' 52%,'+c+' 52%)':a;
   }else if(reference){
     const img=grid.ownerDocument.createElement('img');
     img.loading='lazy';img.decoding='async';img.alt='';img.referrerPolicy='no-referrer';img.src=reference;
     img.addEventListener('error',()=>{img.remove();picture.textContent=alternate;},{once:true});picture.append(img);
   }else{
     picture.classList.add(empty?'wardrobe-tile-empty':'wardrobe-tile-placeholder');picture.textContent=empty?'∅':alternate;
   }
   b.append(picture);grid.append(b);
 }
 const choose=value=>{for(const tile of grid.children)tile.setAttribute('aria-pressed',String(tile.dataset.value===String(value)));};
 grid.onclick=e=>{const b=e.target.closest('button[data-value]');if(!b||!grid.contains(b))return;onPick(b.dataset.value);};
 choose(selected);return choose;
}
