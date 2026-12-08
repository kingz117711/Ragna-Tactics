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
export function hudButtons(activePage) {
  const active=hudGroup(activePage)?.id;
  return HUD_DESTINATIONS.map(({id,label,pages},index)=>
    `<button type="button" class="text-button${index>=3?' hud-wide':''}" data-hub-tab="${pages[0][0]}" ${id===active?'aria-current="page"':''}>${label}</button>`
  ).join('')+`<button type="button" class="text-button hud-more" data-hub-tab="more" ${activePage==='more'?'aria-current="page"':''}>More</button>`;
}
export function lowFieldSp(character,maxSp){
  return Boolean(character.mapId && character.status!=='down' && character.hp>0 && maxSp>0 &&
    Number.isFinite(character.sp) && character.sp/maxSp<=0.25);
}
