import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';
for(const width of [390,1440])test(`the skill sheet shows the exact new variable cast threshold at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:900});
 await page.route('https://**',r=>r.abort());
 const s=createGame(234),c=s.characters[0];
 Object.assign(c,{job:'warlock',level:150,jobLevel:50,buildId:'wizard-storm',skills:{storm_gust:1},attributes:{int:119,dex:119}});
 await page.addInitScript(({raw,key})=>localStorage.setItem(key,raw),{raw:encodeSave(s),key:SAVE_KEY});
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await page.locator(width===390?'#open-sheet-btn':'[data-open-sheet="c1"]').click();
 await page.locator('[data-workspace-page="skills"]').click();
 const banner=page.locator('.skill-cast-banner');
 await expect(banner).toContainText('0.05s');
 await expect(banner).toContainText('DEX 120/155');
 await expect(banner).toContainText('2×DEX+INT 360/380');
 await expect(banner).not.toHaveClass(/is-instant/);
});
