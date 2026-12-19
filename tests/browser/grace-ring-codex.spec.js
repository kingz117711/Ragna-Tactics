import {test,expect} from '@playwright/test';
for(const width of [1440,390])test('Index shows the Grace ring and Pendant bonuses at '+width,async({page})=>{
 test.setTimeout(35000);
 await page.setViewportSize({width,height:900});
 await page.route('https://**',r=>r.abort());
 await page.goto('/?skip-login=1');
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
 for(const [name,bonus,source] of [['Grace Magic Ring',8,'Eremes Guile'],['Pendant of Maelstrom',4,'Dolor of Thanatos']]){
  await q.fill(name);
  const row=index.locator('.codex-index-entry').filter({hasText:name});
  await expect(row).toContainText('Damaging skills +'+bonus+'%');
  await expect(row).toContainText('SP recovery +'+bonus+'%');
  await expect(row).toContainText(source);
 }
});
