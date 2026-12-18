// Top-level destinations and their existing pages; no gameplay commands here.
export const HUD_DESTINATIONS = [
  { id:'world', label:'World', pages:[['world','Overview'],['atlas','Atlas'],['guide','Field Guide'],['book','Codex']] },
  { id:'party', label:'Party', pages:[['guild','Roster'],['pets','Pets']] },
  { id:'bag', label:'Bag', pages:[['bag','Equipment'],['supplies','Supplies'],['cards','Cards'],['materials','Materials']] },
  { id:'camp', label:'Camp', pages:[['merchant','Merchant'],['refine','Refine'],['enchant','Enchant'],['storage','Insignias'],['exchange','Exchange']] },
  { id:'quests', label:'Quests', pages:[['bounties','Bounties'],['expeditions','Expeditions'],['rewards','MVP rewards']] },
  { id:'social', label:'Guild', pages:[['account-guild','Members'],['account-friends','Friends']] },
];
export const hudGroup = page => HUD_DESTINATIONS.find(group=>group.pages.some(([id])=>id===page));
const fieldRoutes=[
  ['world','World'],['guild','Party'],['bag','Bag'],
  ['refine','Camp',true],['bounties','Quests',true],['account-guild','Guild',true],
];
export function fieldHudPage(page){
  if(page==='supplies'||page==='merchant'||page==='more')return page;
  const group=hudGroup(page);
  if(!group)return null;
  return group.id==='camp'?'refine':group.pages[0][0];
}
const more=active=>`<button type="button" class="text-button hud-more" data-hub-tab="more" ${active?'aria-current="page"':''}>More</button>`;
export function hudButtons(activePage,{field=false}={}) {
  if(field){
    const button=([page,label,secondary])=>
      `<button type="button" class="text-button${secondary?' hud-wide':''}" data-hub-tab="${page}">${label}</button>`;
    return `<div class="hub-cluster hud-main-cluster" role="group" aria-label="Main tabs">${fieldRoutes.map(button).join('')}
      ${more(false)}
    </div><div class="hub-cluster hud-shop-cluster" role="group" aria-label="Shop and supplies">
      ${[['supplies','Supplies'],['merchant','Merchant']].map(button).join('')}
      <button type="button" class="text-button" data-action="open-tavern" aria-controls="tavern-map" hidden>Tavern</button>
      <button type="button" class="text-button" data-tower-practice aria-haspopup="dialog">Tower</button>
    </div>`;
  }
  const active=hudGroup(activePage)?.id;
  return HUD_DESTINATIONS.map(({id,label,pages},index)=>
    `<button type="button" class="text-button${index>=3?' hud-wide':''}" data-hub-tab="${id==='camp'?'refine':pages[0][0]}" ${id===active?'aria-current="page"':''}>${label}</button>`
  ).join('')+more(activePage==='more');
}
export function lowFieldSp(character,maxSp){
  return Boolean(character.mapId && character.status!=='down' && character.hp>0 && maxSp>0 &&
    Number.isFinite(character.sp) && character.sp/maxSp<=0.25);
}
