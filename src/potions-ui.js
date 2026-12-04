import { POTIONS, POTION_CARRY_CAP, POTION_ORDER_CAP, POTION_BANK_CAP, carriedPotion, potionCarry, potionRestore } from './potions.js';
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>n.toLocaleString();
const CUSTOM_BOTTLES={azure_potion:'azure-potion.svg',cobalt_potion:'cobalt-potion.svg',sapphire_potion:'sapphire-potion.svg',royal_sp_potion:'royal-sp-potion.svg'};
export const potionIconPath=id=>'/assets/item-icons/'+(CUSTOM_BOTTLES[id]??(POTIONS[id]?.roId+'.png'));
let shopPotion='red_potion';
const tierInfo=p=>`Lv. ${p.level} · ${p.amount}${p.fraction?` or ${Math.round(p.fraction*100)}% max`:''} ${p.effect.toUpperCase()}`;
function supplyCounter(state){
  const selected=POTIONS[shopPotion];
  const cards=Object.entries(POTIONS).map(([id,p])=>`
    <label class="supply-option" data-potion-resource="${p.effect}" ${p.effect===selected.effect?'':'hidden'}>
      <input type="radio" name="potion" value="${id}" ${id===shopPotion?'checked':''}>
      <img class="gear-icon" src="${potionIconPath(id)}" alt="" width="28" height="28">
      <span class="supply-item"><strong>${p.name}</strong><small>${tierInfo(p)}</small></span>
      <span class="supply-balance"><strong>${num(state.inventory.items[id]||0)}</strong><small>shared</small></span>
    </label>`).join('');
  return `<div data-potion-controls class="supply-counter">
    <p class="tiny muted">Buy straight into shared stock. Assign potions to adventurers in <strong>Personal Bag → Travel Supply</strong>.</p>
    <form data-potion-form="buy" class="supply-order">
      <div class="supply-switch" role="group" aria-label="Potion type">
        <button type="button" data-supply-resource="hp" aria-pressed="${selected.effect==='hp'}">HP potions</button>
        <button type="button" data-supply-resource="sp" aria-pressed="${selected.effect==='sp'}">SP potions</button>
      </div>
      <fieldset class="supply-list"><legend class="supply-visually-hidden">Choose potion</legend>${cards}</fieldset>
      <div class="supply-buy-line">
        <label>Quantity<input name="quantity" type="number" inputmode="numeric" min="1" max="${POTION_ORDER_CAP}" value="1" required></label>
        <button type="submit">Buy to shared stock</button>
      </div>
      <p data-potion-price role="status"></p>
    </form></div>`;
}
export function potionSupplies(state,{buy=false,owners=state.characters}={}) {
  if(buy)return supplyCounter(state);
  const options=Object.entries(POTIONS).map(([id,p])=>
    '<option value="'+id+'">'+p.name+' · Lv. '+p.level+'</option>').join('');
  const bank=Object.entries(POTIONS).map(([id,p])=>
    '<div class="inventory-row"><img class="gear-icon" src="'+potionIconPath(id)+'" alt="" width="24" height="24"><div><strong>'+p.name+'</strong><p>Lv. '+p.level+' · '+p.amount+' '+p.effect.toUpperCase()+
    (p.fraction?' minimum or '+Math.round(p.fraction*100)+'% max':'')+'</p></div><span>×'+num(state.inventory.items[id]||0)+'</span></div>').join('');
  const carries=owners.map(c=>{
    const eligible=!c.mapId&&c.status!=='down';
    const packed=Object.keys(POTIONS).filter(id=>carriedPotion(c,id)>0).map(id=>POTIONS[id].name+' ×'+num(carriedPotion(c,id))).join(' · ');
    return `<section class="shop-band bag-travel-owner">
      <h5>${esc(c.name)} · Lv. ${c.level}</h5>
      <p><strong>${potionCarry(c,'hp')} / ${POTION_CARRY_CAP} HP · ${potionCarry(c,'sp')} / ${POTION_CARRY_CAP} SP</strong></p>
      <p class="tiny muted">${packed||'No potions carried.'}</p>
      ${eligible?`<form data-potion-form="move" data-potion-owner="${esc(c.id)}">
        <label>Potion for ${esc(c.name)}<select name="potion">${options}</select></label>
        <label>Quantity<input name="quantity" type="number" inputmode="numeric" min="1" max="${POTION_CARRY_CAP}" value="1" required></label>
        <p data-potion-transfer-status role="status"></p>
        <button type="submit" value="carry">Carry from shared stock</button>
        <button type="submit" value="return">Return to shared stock</button>
      </form>`:'<p class="tiny muted">Return to camp and recover to change carried supplies.</p>'}
    </section>`;
  }).join('');
  return `<div data-potion-controls class="bag-travel-controls"><section><h4>Shared potion stock</h4><p class="tiny muted">Buy at the Camp Merchant or find potions in the field.</p><div class="bag-travel-bank">${bank}</div></section><section><h4>Assign to adventurers</h4><p class="tiny muted">Each adventurer can carry 100 HP and 100 SP potions. Auto-use draws only from their own carry.</p><div class="bag-travel-owners">${carries}</div></section></div>`;
}
export function mountPotionSupplies(root,state,{stats,onCommand,onDone}) {
  for(const area of root.querySelectorAll('[data-potion-controls]')) {
    for(const form of area.querySelectorAll('[data-potion-form]')) {
      const f=form.elements;
      const buying=form.dataset.potionForm==='buy';
      const c=state.characters.find(v=>v.id===form.dataset.potionOwner);
      function update() {
        const p=POTIONS[f.potion.value],n=Number(f.quantity.value);
        const bank=state.inventory.items[f.potion.value]||0;
        const help=form.querySelector('[role="status"]');
        if(buying) {
          shopPotion=f.potion.value;
          const valid=Number.isSafeInteger(n)&&n>0&&n<=POTION_ORDER_CAP;
          const available=valid&&n+bank<=POTION_BANK_CAP&&n*p.price<=state.inventory.zeny;
          form.querySelector('[type="submit"]').disabled=!available;
          const total=valid?num(n*p.price)+' Zeny total':`Choose 1–${num(POTION_ORDER_CAP)}.`;
          const reason=valid&&n+bank>POTION_BANK_CAP?' · Storage full':valid&&n*p.price>state.inventory.zeny?' · Not enough Zeny':'';
          help.textContent=num(p.price)+' Zeny each · '+total+reason;
        }
        else {
          const st=stats(c);
          help.textContent=num(bank)+' shared · Lv. '+p.level+' · Restores '+num(potionRestore(f.potion.value,st[p.effect]))+' '+p.effect.toUpperCase()+' for '+c.name+'.';
        }
      }
      if(buying)for(const tab of form.querySelectorAll('[data-supply-resource]'))tab.addEventListener('click',()=>{
        const resource=tab.dataset.supplyResource;
        for(const btn of form.querySelectorAll('[data-supply-resource]'))btn.setAttribute('aria-pressed',String(btn===tab));
        for(const row of form.querySelectorAll('[data-potion-resource]'))row.hidden=row.dataset.potionResource!==resource;
        if(POTIONS[f.potion.value]?.effect!==resource)form.querySelector(`[data-potion-resource="${resource}"] input`).checked=true;
        update();
      });
      form.addEventListener('input',update);
      form.addEventListener('submit',event=>{
        event.preventDefault();
        const id=f.potion.value,quantity=Number(f.quantity.value);
        if(onCommand({type:buying?'buy-potion-stock':'move-potion-stock',potion:id,quantity,owner:c?.id,direction:event.submitter?.value||'carry'}))onDone();
      });
      update();
    }
  }
}
