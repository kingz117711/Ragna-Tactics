import {readFileSync} from 'node:fs';
import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

for(const mobile of [false,true])test.describe(mobile?"Touch":"Desktop",()=>{
  test.use({hasTouch:mobile});
  test(`Current map and live buff effects at ${mobile?'390px':'1440px'}`,async({page})=>{
    const width=mobile?390:1440;
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.setViewportSize({width,height:mobile?844:950});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.route('https://**',r=>r.abort());
    const donors=process.env.RT_MAP_ICON_DONORS;
    if(donors)await page.route(/\/(12016|nj_bunsinjyutsu)\.png$/,route=>{
      const file=new URL(route.request().url()).pathname.split('/').at(-1);
      return route.fulfill({contentType:'image/png',body:readFileSync(donors+'/'+file)});
    });
    if(process.env.RT_MAP_STUB_ART==='1')await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
      body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
    const s=createGame(148), [c, ally]=s.characters;
    Object.assign(c,{job:'oboro',level:130,jobLevel:50,skills:{ninja_sixteenth_night:5},autoBuffEnabled:false,manualHotbar:['ninja_sixteenth_night',null,null,null,null,null,null,null]});
    for (const actor of [c,ally]){
      expect(command(s,{type:'deploy',ids:[actor.id],mapId:'meadow'})).toBeNull();
      Object.assign(actor,{order:'hold',hp:stats(actor).hp,sp:stats(actor).sp,autoBattle:{...actor.autoBattle,enabled:false},tactics:{...actor.tactics,autoSkill:false}});
    }
    ally.supplyBuffs={move:{item:'windstep',remaining:45}};
    await page.addInitScript(({raw,key})=>localStorage.setItem(key,raw),{raw:encodeSave(s),key:SAVE_KEY});
    await page.goto('/?skip-login=1&hud-preview=1',{waitUntil:'domcontentloaded'});
    await expect(page.locator('#loading')).toBeHidden({timeout:25000});
    await page.locator('#roster [data-character="'+ally.id+'"]').click();
    const hud=page.getByRole('region',{name:'Active field buffs'});
    await expect(hud).toBeVisible();
    const mapData=page.getByRole('button',{name:'Map Data'});
    await expect(mapData).toBeVisible();
    const mapButton=await mapData.boundingBox(), minimap=await page.locator('#minimap').boundingBox();
    expect(mapButton.x).toBeGreaterThanOrEqual(minimap.x-1);
    expect(mapButton.x+mapButton.width).toBeLessThanOrEqual(minimap.x+minimap.width+1);
    await mapData.click();
    const modal=page.getByRole('dialog');
    await expect(modal.getByRole('heading',{name:'South Prontera'})).toBeVisible();
    await expect(modal.getByRole('heading',{name:'Monsters'})).toBeVisible();
    const poring=modal.getByRole('button',{name:/^Poring Lv\./}).first(), detail=modal.locator('#map-intel-selection');
    await poring.click();
    await expect(poring).toHaveAttribute('aria-pressed','true');
    await expect(detail.getByRole('heading',{name:'Poring'})).toBeVisible();
    await expect(detail.getByText('Poring Card',{exact:true})).toBeVisible();
    await expect(detail.getByText('Jellopy',{exact:true})).toBeVisible();
    if(process.env.RT_MAP_STUB_ART!=='1')await expect.poll(()=>poring.locator('img').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
    const another=modal.locator('[data-map-intel-mob]').filter({hasNotText:/^Poring/}).first();
    const species=await another.locator('strong').textContent();
    await another.click();
    await expect(poring).toHaveAttribute('aria-pressed','false');
    await expect(detail.getByRole('heading',{name:species,exact:true})).toBeVisible();
    await expect(detail.getByRole('heading',{name:'Poring',exact:true})).toHaveCount(0);
    await expect(detail.getByText('Poring Card',{exact:true})).toHaveCount(0);
    await poring.click();
    await expect(detail.getByText('Field equipment')).toBeVisible();
    await expect(detail.locator('details')).toHaveCount(1);
    expect(await detail.locator('.map-intel-items li').count()).toBeGreaterThanOrEqual(2);
    expect(await detail.locator('.map-intel-items li').count()).toBeLessThanOrEqual(3);
    await expect(detail.getByText('Relic drops')).toHaveCount(0);
    await expect(detail.getByText('Items depend on your roster’s jobs.')).toHaveCount(0);
    if(process.env.RT_MAP_EVIDENCE)await page.screenshot({path:`${process.env.RT_MAP_EVIDENCE}/map-data-${width}.png`,animations:'disabled'});
    await modal.getByRole('button',{name:'Close dialog'}).click();
    await expect(mapData).toBeFocused();
    await expect(hud).toBeVisible();
    if(mobile){
      const mapRail=await page.locator('#map-list').boundingBox(), buffRail=await hud.boundingBox();
      const nav=await page.locator('.navigator-panel').boundingBox();
      expect(buffRail.y).toBeGreaterThanOrEqual(mapRail.y+mapRail.height);
      expect(buffRail.x+buffRail.width).toBeLessThan(nav.x);
    }
    const dash=hud.getByRole('button',{name:'Movement Speed Potion'});
    if(mobile)await dash.tap();else await dash.hover();
    const hint=hud.getByRole('tooltip');
    await expect(hint).toContainText('+25% movement speed.');
    const time=await hint.textContent();
    await expect.poll(()=>hint.textContent()).not.toBe(time);
    if(mobile){await dash.tap();await expect(hint).toBeHidden();}else{
      await page.mouse.move(1,1);
      await dash.focus();
      await expect(hint).toBeVisible();
      await dash.press('Escape');
      await expect(hint).toBeHidden();
    }
    await page.locator('#roster [data-character="'+c.id+'"]').click();
    const hotbar=page.locator('#manual-hotbar');
    await expect(hotbar).toBeVisible();
    await expect(dash).toHaveCount(0);
    await hotbar.getByRole('button',{name:/Sixteenth Night/}).click();
    const skill=hud.getByRole('button',{name:'Sixteenth Night'});
    await expect(skill).toBeVisible();
    if(mobile)await skill.tap();else await skill.hover();
    await expect(hint).not.toContainText(c.name);
    await expect(hint).toContainText('cast time');
    await expect(hint).toContainText('remaining');
    const tipBox=await hint.boundingBox();
    expect(tipBox.x).toBeGreaterThanOrEqual(0);
    expect(tipBox.x+tipBox.width).toBeLessThanOrEqual(width);
    if(donors){
      await expect.poll(()=>skill.locator('img').evaluate(img=>img.naturalWidth)).toBe(24);

    }
    if(process.env.RT_MAP_EVIDENCE)await page.screenshot({path:`${process.env.RT_MAP_EVIDENCE}/buffs-${width}.png`,animations:'disabled'});
    if(donors){
      await skill.locator('img').evaluate(img=>{img.src='/assets/not-an-icon.png';});
      await expect(skill).toHaveText('SN');
    }
    await page.evaluate(async()=>{
      const {tickSupportTimed}=await import('/src/support-ro-skills.js');
      const actor=window.__ragnaDebug.renderer.previousFrame.state.characters[0];
      tickSupportTimed(actor,13);
    });
    await expect(skill).toHaveCount(0);
    await expect(hud).toBeHidden();
    await page.locator('#roster [data-character="'+ally.id+'"]').click();
    await expect(dash).toBeVisible();
    const panel=page.locator('#adventurer-panel');
    await page.locator('[data-open-sheet="'+ally.id+'"]').click();
    await expect(panel).toBeVisible();
    await expect(hud).toBeHidden();
    await panel.getByRole('button',{name:'Close character panel'}).click();
    await expect(dash).toBeVisible();
    expect(errors).toEqual([]);
  });
});
