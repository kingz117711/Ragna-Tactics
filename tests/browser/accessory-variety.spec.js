import {test,expect} from '@playwright/test';
import {createGame,addGearToBag} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [390,1440])test('Gear compares and saves distinct trinkets at '+width+'px',async({page})=>{
 const s=createGame(702),[c]=s.characters;
 Object.assign(c,{level:150,job:'guillotineCross',jobLevel:50});
 const gear=[
  ['armory_trinket_140_trinket2','Intermediate Leaf Talisman',/Accessory move speed \+5%/],
  ['armory_trinket_140_forge2','Imperial Attack Ring',/ASPD \+|Basic attacks \+5%/],
  ['armory_trinket_150_trinket2',"Asteria's Ring-LT",/Crit damage \+5%/],
  ['armory_trinket_140_trinket1','Pendant of Maelstrom',/Damaging skills \+4%/],
  ['armory_trinket_150_trinket1','Grace Magic Ring',/Damaging skills \+8%/],
 ];
 for(const [id] of gear)addGearToBag(s,id,[]);
 await page.setViewportSize({width,height:880});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(raw=>{
  if(window.top!==window||sessionStorage.getItem('variety-fixture'))return;
  sessionStorage.setItem('variety-fixture','1');localStorage.setItem('ragna-tactics:save:v1',raw);
 },encodeSave(s));
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await page.locator(width<600?'#open-sheet-btn':'[data-open-sheet="c1"]').click();
 await page.locator('[data-workspace-page="gear"]').click();
 const workbench=page.getByRole('region',{name:'Equipment workbench'});
 await workbench.getByRole('button',{name:'All gear',exact:true}).click();
 const search=workbench.getByRole('searchbox',{name:'Search gear'});
 const compare=workbench.getByRole('region',{name:'Compare selected equipment'});
 for(const [id,label,expected] of gear){
  await search.fill(label);
  await workbench.locator('[data-gear-group^="'+id+'@"]').click();
  await expect(compare).toContainText(expected);
 }
 const [id,label]=gear.at(-1);await search.fill(label);
 await workbench.locator('[data-gear-group^="'+id+'@"]').click();
 await compare.getByRole('button',{name:'Equip selected'}).click();
 const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0].gear.accessory1?.itemId);
 await expect.poll(stored).toBe(id);
 await page.reload();await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await expect.poll(stored).toBe(id);
 expect(errors).toEqual([]);
});
