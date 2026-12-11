import {SUPPLY_CATALOG,POTION_IDS} from './travel-supplies.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const pct = value => Math.min(95,Math.max(0,Math.round((Number(value)||0)*100)));

export function ordersSupplyMarkup({hp,sp,tools='',saved=null,restock=false,restockReason=''}) {
  const control = (key,label,data) => {
    const value = pct(data.threshold);
    const item=data.restockItem;
    const itemName=SUPPLY_CATALOG[item]?.name;
    return `<label class="tactics-setting" for="orders-${key}-threshold">
      <span>${label}<output for="orders-${key}-threshold">${value}%</output></span>
      <input type="range" id="orders-${key}-threshold" name="${key}" min="0" max="95" step="5" value="${value}">
      <small>${esc(data.note)} · ${Number(data.count)||0} carried</small></label>
    ${restock && itemName ? `<div class="orders-restock-shortcut"><small>${esc(itemName)} · ${Number(data.restockHeld)||0} carried</small></div>` : ''}
    <label class="orders-potion-priority" for="orders-${key}-priority">${key.toUpperCase()} potion priority
      <select name="${key}Priority" id="orders-${key}-priority"><option value="">Smart choice</option>
        ${POTION_IDS.filter(id=>SUPPLY_CATALOG[id].effect===key).map(id=>`<option value="${id}" ${id===data.priority?'selected':''}>${esc(SUPPLY_CATALOG[id].name)} first</option>`).join('')}
      </select><small>If that potion runs out, use the smart choice from what’s carried.</small></label>`;
  };
  return `<div class="orders-supply-panel">
    <form id="orders-supply-form">
      <p class="tiny muted">Use a potion below the chosen threshold. Set either to 0% to turn it off. These settings apply only to the selected adventurer. When Auto SP is on, a carried potion can also help cast a ready attack if you are just short of SP.</p>
      <div class="orders-supply-thresholds"><div>${control('hp','HP potion below',hp)}</div><div>${control('sp','SP potion below',sp)}</div></div>
      <div class="orders-supply-actions"><button type="button" data-modal-action="orders-supply-close">Close</button>${restock?(restockReason?`<small>${esc(restockReason)}</small>`:'<button type="button" data-open-restock="potions">Restock potions</button>'):''}<button type="submit" class="primary">Save Auto Potions</button></div>
    </form>${tools}${saved ? `<p role="status" class="tiny">${esc(saved)}</p>` : ''}</div>`;
}

const orderGroups = [
  ['Element scrolls',['fire_converter','water_converter','wind_converter','earth_converter']],
  ['Speed potions',['windstep','quickstrike']],
];
export function ordersUtilityToolsMarkup() {
  const item = id => `<div data-orders-utility-item="${id}" class="orders-supply-utility-item"><span><strong>${esc(SUPPLY_CATALOG[id].name)}</strong><small id="orders-stock-${id}"></small></span>
    <div class="orders-boost-actions"><button type="button" data-orders-auto="${id}" aria-label="Automatically use ${esc(SUPPLY_CATALOG[id].name)}" aria-pressed="false">Auto off</button>
    <button type="button" data-orders-use="${id}" aria-label="Use ${esc(SUPPLY_CATALOG[id].name)}" aria-describedby="orders-stock-${id}" disabled>Use</button></div></div>`;
  return `<div data-orders-utility class="orders-supply-utility">
    <p class="tiny muted">Choose Auto to refresh a boost when it expires. Only one converter can be automatic at a time. Use activates it once.</p>
    ${orderGroups.map(([name,ids])=>`<fieldset><legend>${name}</legend><div>${ids.map(item).join('')}</div></fieldset>`).join('')}
    <p class="tiny" role="status"></p></div>`;
}

export function restockSummaryMarkup(quote,message='',itemQuote=false) {
  if(itemQuote){
    const n=v=>Number(v).toLocaleString('en-US');
    const row=(label,value)=>`<div><dt>${label}</dt><dd>${value}</dd></div>`;
    return `<dl class="restock-amounts">${row('From shared stock',n(quote.fromStock))}${row('To buy',n(quote.buy))}${row('Carry after restock',`${n(quote.final)} / ${n(quote.maxTarget)}`)}</dl>
      <dl class="restock-total">${row('Total cost',`${n(quote.cost)} Zeny`)}</dl>
      ${quote.final===quote.held?'<p class="restock-notice">No more supplies are needed for this target.</p>':''}
      ${quote.limited?'<p class="restock-notice">Your travel pack can’t fit the full target.</p>':''}
      ${!quote.affordable?`<p class="restock-notice">Short ${n(quote.shortfall)} Zeny.${quote.affordableTarget>quote.held?` You can carry up to ${n(quote.affordableTarget)} with your current balance.`:''}</p>`:''}
      ${message?`<p class="restock-notice" role="status">${esc(message)}</p>`:''}`;
  }
  const stock=`Pack ${quote.fromStock} from shared stock · Buy ${quote.buy} for ${quote.cost.toLocaleString('en-US')} Zeny`;
  return `<p>${quote.held} carried now · ${quote.final} after restock</p>
    <p><strong>${stock}</strong></p>
    ${quote.held>=quote.maxTarget?`<p>Full · ${quote.held}/${quote.maxTarget}</p>`:quote.held>=quote.target?`<p>Carry target already met. You have ${quote.held}.</p>`: ''}
    ${quote.limited?`<p class="tiny muted">Only ${quote.final} fit with your current supplies.</p>`:''}
    ${!quote.affordable?`<p>Short ${quote.shortfall.toLocaleString('en-US')} Zeny. ${quote.affordableTarget>quote.held?`Affordable carry target: ${quote.affordableTarget}.`:'No extra potions fit your budget.'}</p>`:''}
    ${message?`<p>${esc(message)}</p>`:''}`;
}

export function restockMarkup({item, target, quote, inField, waiting=false, message='',resumeMap='',locked=false}) {
  if(locked)return `<form id="potion-restock-form" class="restock-sheet">
    <input name="potion" type="hidden" value="${esc(item)}">
    <div class="restock-inputs"><div><strong>${quote.held} carried</strong><small>Before restock</small></div>
      <label for="restock-carry-target">Carry target<input id="restock-carry-target" name="target" type="number" inputmode="numeric" min="1" max="${quote.maxTarget}" value="${target}" ${waiting?'disabled':''} required></label>
    </div>
    <div data-restock-summary aria-live="polite">${restockSummaryMarkup(quote,message,true)}</div>
    <div class="restock-footer">
      ${resumeMap?`<button type="button" data-resume-restock-hunt aria-label="Resume this hunt in ${esc(resumeMap)}">Resume hunt</button>`:''}
      <button type="button" data-modal-action="orders-supply-close">${waiting?'Cancel purchase':'Close'}</button>
      <button type="submit" class="primary" ${waiting||!quote.affordable||quote.final===quote.held?'disabled':''}>${waiting?'Returning to camp…':inField?'Return &amp; restock':'Restock'}</button>
    </div>
  </form>`;
  const options=POTION_IDS.map(id=>`<option value="${id}" ${item===id?'selected':''}>${esc(SUPPLY_CATALOG[id].name)}</option>`).join('');
  return `<form id="potion-restock-form" class="orders-supply-panel">
    <div class="orders-supply-thresholds">
      ${locked?`<input name="potion" type="hidden" value="${esc(item)}">`:`<label>Potion <select name="potion" ${waiting?'disabled':''}>${options}</select></label>`}
      <label>Carry target <input name="target" type="number" inputmode="numeric" min="1" max="${quote?.maxTarget??100}" value="${target}" ${waiting?'disabled':''} required></label>
    </div>
    <p class="tiny muted">Carry target is the total you want after restocking, not the amount to buy.</p>
    <div data-restock-summary aria-live="polite">${restockSummaryMarkup(quote,message)}</div>
    <div class="orders-supply-actions">
      ${resumeMap?`<button type="button" data-resume-restock-hunt aria-label="Resume this hunt in ${esc(resumeMap)}">Resume this hunt</button>`:''}
      <button type="button" data-modal-action="orders-supply-close">${waiting?'Cancel purchase':'Close'}</button>
      <button type="submit" class="primary" ${waiting||!quote.affordable||quote.final===quote.held?'disabled':''}>${waiting?'Returning to camp…':inField?'Return &amp; restock':'Restock'}</button>
    </div>
  </form>`;
}
