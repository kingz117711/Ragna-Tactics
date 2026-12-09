import {test,expect} from '@playwright/test';
import {FORGE} from '../../src/data.js';
import {createGame} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';
const ids=['volcanic_emblem','dragon_emblem'];
for(const width of [1440,390])test('Forge displays and spends exact six-digit requirements at '+width,async({page})=>{
 test.setTimeout(55000);
 const s=createGame(240);
 for(const id of ids)Object.assign(s.inventory.materials,FORGE[id].materials);
 s.inventory.materials.Dragon_Canine--;
 await page.setViewportSize({width,height:900});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
 await page.goto('/?skip-login=1&hud-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:35000});
 const nav=page.locator('#field-hud-nav');
 const camp=nav.getByRole('button',{name:'Camp',exact:true});
 if(await camp.isVisible())await camp.click();
 else{
  await nav.getByRole('button',{name:'More',exact:true}).click();
  await page.getByRole('navigation',{name:'More destinations'}).getByRole('button',{name:'Camp',exact:true}).click();
 }
 await page.locator('.hud-local-tabs').getByRole('button',{name:'Insignias',exact:true}).click();
 const detail=page.locator('.craft-detail');
 const turn=async(id,material)=>{
  await page.locator(`[data-insignia-pick="${id}"]`).click();
  const row=detail.locator('.insignia-materials li').filter({hasText:material});
  const format=n=>n.toLocaleString('en-US');
  await expect(row).toContainText(`${format(s.inventory.materials[material])} / ${format(FORGE[id].materials[material])}`);
  return detail.locator(`[data-forge="${id}"]`);
 };
 await expect(await turn('dragon_emblem','Dragon_Canine')).toBeDisabled();
 const craft=await turn('volcanic_emblem','Flame Mane');
 await expect(craft).toBeEnabled();
 await craft.click();
 await expect(detail).toContainText('1 already owned');
 await expect(craft).toBeDisabled();
 await expect(detail.locator('.insignia-materials li').filter({hasText:'Flame Mane'})).toContainText('0 / '+FORGE.volcanic_emblem.materials['Flame Mane'].toLocaleString('en-US'));
});
