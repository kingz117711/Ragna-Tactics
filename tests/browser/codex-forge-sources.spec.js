import {test,expect} from '@playwright/test';
for(const width of [1440,390])test('Index shows the actual craft and field paths at '+width,async({page})=>{
 test.setTimeout(35000);
 await page.setViewportSize({width,height:900});
 await page.route('https://**',r=>r.abort());
 await page.goto('/?skip-login=1&hud-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:22000});
 const nav=page.locator('#field-hud-nav');
 const local=name=>page.locator('#modal .hud-local-tabs').getByRole('button',{name,exact:true}).click();
 const open=async name=>{
  const tab=nav.getByRole('button',{name,exact:true});
  if(await tab.isVisible()) await tab.click();
  else{
   await nav.getByRole('button',{name:'More',exact:true}).click();
   await page.getByRole('navigation',{name:'More destinations'}).getByRole('button',{name,exact:true}).click();
  }
 };
 await open('World');
 await local('Codex');
 const q=page.locator('#codex-index-query'), index=page.locator('#codex-index');
 await index.getByRole('button',{name:'Items',exact:true}).click();
 for(const name of ['Volcanic','Dragonward']){
  await q.fill(name);
  await expect(index.locator('.codex-index-entry').filter({hasText:name})).toContainText('Craft: Camp → Insignias');
 }
 await q.fill('Dragon Canine');
 await expect(index).toContainText('Dragon Canine');
 await expect(index).toContainText('Drop: Ferus (Abyss Dragon Isle)');
 await expect(index).not.toContainText('Dragon_Canine');
 await q.fill('Ironward');
 await expect(index).toContainText('No available items or cards match your search.');
 await page.locator('#modal-close').click();
 await open('Camp');
 await local('Insignias');
 await expect(page.locator('[data-insignia-pick="volcanic_emblem"]')).toBeVisible();
 await expect(page.locator('[data-insignia-pick="dragon_emblem"]')).toBeVisible();
});
