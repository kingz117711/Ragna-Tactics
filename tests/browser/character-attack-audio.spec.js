import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

const key='ragna-tactics:save:v1';
const field='meadow';
async function boot(page){
  const s=createGame(41),[first,second]=s.characters;
  command(s,{type:'deploy',ids:[first.id,second.id],mapId:field});
  const target=s.maps[field].monsters.find(m=>m.kind==='poring'&&!m.isElite&&!m.isMiniBoss);
  Object.assign(target,{x:first.x,y:first.y,hp:5000,timer:80,statuses:{stun:{remaining:25,potency:0,sourceId:first.id}}});
  s.maps[field].monsters=[target];
  for(const [i,c] of s.characters.entries()){
    c.x=first.x;c.y=first.y;c.hp=stats(c).hp;c.sp=stats(c).sp;c.order='hold';c.attackTimer=i*.2;
    c.autoBuffEnabled=false;c.tactics={...c.tactics,autoSkill:false};
    c.autoBattle={...c.autoBattle,enabled:false};
  }
  await page.addInitScript(({raw,key})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{raw:encodeSave(s),key});
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
}
const settings=page=>page.getByRole('button',{name:'Open settings'});
const row=page=>page.getByRole('group',{name:'Mute individual characters'});
const all=page=>page.getByRole('checkbox',{name:'Mute all character attacks'});
const close=page=>page.locator('#modal-close');

test('real party damage still resolves while owned sounds mute independently of the soundtrack',async({page})=>{
  await boot(page);
  await page.evaluate(async()=>{
    const {combatAudio}=await import('/src/ro-combat-audio.js');
    window.attackAudioTrace={hits:[],played:[],last:0};
    const observe=combatAudio.observe.bind(combatAudio),play=combatAudio.play.bind(combatAudio);
    combatAudio.observe=(state,mapId)=>{
      const trace=window.attackAudioTrace;
      for(const e of state.effects)
        if(e.mapId===mapId&&e.attackAudioActorId&&e.id>trace.last){trace.hits.push(e.attackAudioActorId);trace.last=e.id;}
      return observe(state,mapId);
    };
    combatAudio.play=async(id,options)=>{
      const result=await play(id,options);
      if(result&&options?.attackActorId)window.attackAudioTrace.played.push(options.attackActorId);
      return result;
    };
  });
  await settings(page).click();
  await expect(row(page).getByRole('checkbox',{name:'Mute Aren'})).not.toBeChecked();
  await row(page).getByRole('checkbox',{name:'Mute Aren'}).check();
  await close(page).click();
  await page.locator('#auto-battle').click();
  await page.locator('#auto-enabled').check();
  await page.locator('[data-auto-apply]').click();
  await page.keyboard.press('r');
  await expect.poll(async()=>page.evaluate(()=>[...new Set(window.attackAudioTrace.hits)].sort())).toEqual(['c1','c2']);
  await expect.poll(async()=>page.evaluate(()=>[...new Set(window.attackAudioTrace.played)].sort())).toEqual(['c2']);
  await settings(page).click();
  await all(page).check();
  await close(page).click();
  await page.evaluate(()=>{window.attackAudioTrace.hits=[];window.attackAudioTrace.played=[];});
  await expect.poll(async()=>page.evaluate(()=>[...new Set(window.attackAudioTrace.hits)].sort())).toEqual(['c1','c2']);
  expect(await page.evaluate(()=>window.attackAudioTrace.played)).toEqual([]);
  await expect(page.locator('#map-music')).toHaveAttribute('data-playing','true');
});

test('individual and global choices persist separately at 390px and preserve the existing combat master',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>{
    if(!localStorage.getItem('ragna-tactics-display'))
      localStorage.setItem('ragna-tactics-display',JSON.stringify({combatSound:false,cameraShake:true,combatText:'highlights'}));
  });
  await boot(page);
  await settings(page).click();
  await row(page).getByRole('checkbox',{name:'Mute Lyra'}).check();
  await all(page).check();
  await page.reload();
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await settings(page).click();
  await expect(all(page)).toBeChecked();
  await expect(row(page).getByRole('checkbox',{name:'Mute Lyra'})).toBeChecked();
  await expect(row(page).getByRole('checkbox',{name:'Mute Aren'})).not.toBeChecked();
  await expect(page.getByRole('checkbox',{name:'All combat sound effects'})).not.toBeChecked();
  await expect(page.locator('#combat-text')).toHaveValue('highlights');
  await expect(page.locator('#combat-shake')).toBeChecked();
  await all(page).uncheck();
  await expect(row(page).getByRole('checkbox',{name:'Mute Lyra'})).toBeChecked();
});
