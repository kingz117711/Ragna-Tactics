import { POTIONS, POTION_CARRY_CAP, POTION_ORDER_CAP, carriedPotion, potionCarry, potionRestore } from './potions.js';
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>n.toLocaleString();
export function potionSupplies(state,{buy=false,owners=state.characters}={}) {
  const options=Object.entries(POTIONS).map(([id,p])=>
    '<option value="'+id+'">'+p.name+' · Lv. '+p.level+'</option>').join('');
  const bank=Object.entries(POTIONS).map(([id,p])=>
    '<div class="inventory-row"><img class="gear-icon" src="/assets/item-icons/'+p.roId+'.png" alt="" width="24" height="24"><div><strong>'+p.name+'</strong><p>Lv. '+p.level+' · '+p.amount+' '+p.effect.toUpperCase()+
    (p.fraction?' minimum or '+Math.round(p.fraction*100)+'% max':'')+'</p></div><span>×'+num(state.inventory.items[id]||0)+'</span></div>').join('');
  const order=buy?`<form data-potion-form="buy" class="shop-band">
    <label>Buy to shared stock<select name="potion">${options}</select></label>
    <label>Quantity<input name="quantity" type="number" inputmode="numeric" min="1" max="${POTION_ORDER_CAP}" value="1" required></label>
    <p data-potion-price role="status"></p><button type="submit">Buy to shared stock</button>
  </form>`:'';
  const carries=owners.map(c=>{
    const eligible=!c.mapId&&c.status!=='down';
    const packed=Object.keys(POTIONS).filter(id=>carriedPotion(c,id)>0).map(id=>POTIONS[id].name+' ×'+num(carriedPotion(c,id))).join(' · ');
    return `<section class="shop-band">
      <h4>${esc(c.name)} · Lv. ${c.level}</h4>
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
  return `<div data-potion-controls><p>Buy for the whole account, then equip potions at camp. Each adventurer carries up to 100 HP and 100 SP potions total, across tiers. Auto-use consumes only that adventurer’s stock.</p>
    ${order}<details class="shop-band"><summary>Shared potion stock</summary>${bank}</details>${carries}</div>`;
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
        if(buying) help.textContent=num(p.price)+' Zeny each · '+num(n*p.price)+' Zeny total · '+num(bank)+' shared';
        else {
          const st=stats(c);
          help.textContent=num(bank)+' shared · Lv. '+p.level+' · Restores '+num(potionRestore(f.potion.value,st[p.effect]))+' '+p.effect.toUpperCase()+' for '+c.name+'.';
        }
      }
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
