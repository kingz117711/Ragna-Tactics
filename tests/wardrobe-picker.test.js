import test from 'node:test';
import assert from 'node:assert/strict';
import {wardrobeTile,hairSwatch,outfitSwatch,wireWardrobeTiles} from '../src/wardrobe-picker.js';
import {hairStylesFor,FREE_ACCESSORIES} from '../src/wardrobe.js';
import {wardrobeMarkup} from '../src/wardrobe-ui.js';
import {CUSTOM_HAIR_DYES,transformHairRgba} from '../src/tactics-hair-dyes.js';
test('all supported hairstyle silhouettes and fitted accessories have sprite tiles',()=>{
 for(const sex of ['m','f']){
   const styles=hairStylesFor(0,sex);assert.equal(styles.length,20);
   for(const style of styles)assert.ok(wardrobeTile('hair-'+sex+'-'+style+'-0'));
   for(const slot of Object.values(FREE_ACCESSORIES))for(const k of Object.keys(slot))assert.ok(wardrobeTile('piece-'+k+'-'+sex),k);
 }
});
test('seven solid swatches use the same colour mapping as the renderer',()=>{
 assert.equal(CUSTOM_HAIR_DYES.length,7);
 for(const [id] of CUSTOM_HAIR_DYES)assert.equal(parseInt(hairSwatch(id).slice(1),16),transformHairRgba(0x808080ff,id)>>>8);
 assert.ok(outfitSwatch(9).includes('/'));
});
test('grid supports named buttons, pressed states, selecting and reading labels',()=>{
 class E{
  constructor(){this.children=[];this.attrs={};this.dataset={};this.style={};this.ownerDocument=doc;this.classList={add(){}};}
  setAttribute(k,v){this.attrs[k]=v;}
  replaceChildren(){this.children=[];}
  append(e){this.children.push(e);}
  contains(e){return this.children.includes(e);}
  closest(){return this;}
  addEventListener(){}
 }
 const doc={createElement:()=>new E()};
 const grid=new E();let value='';
 const select=wireWardrobeTiles(grid,[{value:2,label:'Original style',tile:wardrobeTile('hair-m-2-0')},{value:5,label:'Style 5',tile:wardrobeTile('hair-m-5-0')}],{onPick:k=>{value=k;select(k);},selected:2,legend:'Hairstyle'});
 assert.equal(grid.attrs['aria-label'],'Hairstyle');
 assert.equal(grid.children[0].attrs['aria-pressed'],'true');
 grid.onclick({target:grid.children[1]});
 assert.equal(value,'5');
 assert.equal(grid.children[1].attrs['aria-pressed'],'true');
 assert.equal(grid.children[1].attrs['aria-label'],'Style 5');
 assert.equal(grid.children[0].attrs['aria-pressed'],'false');
});
test('only adventurer and pose retain visible dropdown controls',()=>{
 const html=wardrobeMarkup([{id:1,name:'Novice'}]);
 assert.equal((html.match(/<select(?! hidden)/g)??[]).length,2);
 for(const key of ['style','dye','outfit','piece'])assert.match(html,new RegExp('data-'+key+'-grid'));
 assert.doesNotMatch(html,/Costume shortlist|data-costume-grid|divine-pride/i);
});
