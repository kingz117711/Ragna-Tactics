import {SUPPLY_CATALOG,POTION_IDS} from './travel-supplies.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const pct = value => Math.min(95,Math.max(0,Math.round((Number(value)||0)*100)));

export function ordersSupplyMarkup({hp,sp,tools='',saved=null}) {
  const control = (key,label,data) => {
    const value = pct(data.threshold);
    return `<label class="tactics-setting" for="orders-${key}-threshold">
      <span>${label}<output for="orders-${key}-threshold">${value}%</output></span>
      <input type="range" id="orders-${key}-threshold" name="${key}" min="0" max="95" step="5" value="${value}">
      <small>${esc(data.note)} · ${Number(data.count)||0} available</small></label>
    <label class="orders-potion-priority" for="orders-${key}-priority">${key.toUpperCase()} potion priority
      <select name="${key}Priority" id="orders-${key}-priority"><option value="">Smart choice</option>
        ${POTION_IDS.filter(id=>SUPPLY_CATALOG[id].effect===key).map(id=>`<option value="${id}" ${id===data.priority?'selected':''}>${esc(SUPPLY_CATALOG[id].name)} first</option>`).join('')}
      </select><small>If that potion runs out, use the smart choice from what’s carried.</small></label>`;
  };
  return `<div class="orders-supply-panel">
    <form id="orders-supply-form">
      <p class="tiny muted">Use a potion below the chosen threshold. Set either to 0% to turn it off. These settings apply only to the selected adventurer.</p>
      <div class="orders-supply-thresholds"><div>${control('hp','HP potion below',hp)}</div><div>${control('sp','SP potion below',sp)}</div></div>
      <div class="orders-supply-actions"><button type="button" data-modal-action="orders-supply-close">Close</button><button type="submit" class="primary">Save Auto Potions</button></div>
    </form>${tools}${saved ? `<p role="status" class="tiny">${esc(saved)}</p>` : ''}</div>`;
}

const orderGroups = [
  ['Element scrolls',['fire_converter','water_converter','wind_converter','earth_converter']],
  ['Speed potions',['windstep','quickstrike']],
];
export function ordersUtilityToolsMarkup() {
  const item = id => `<div data-orders-utility-item="${id}" class="orders-supply-utility-item"><span><strong>${esc(SUPPLY_CATALOG[id].name)}</strong><small id="orders-stock-${id}"></small></span>
    <button type="button" data-orders-use="${id}" aria-label="Use ${esc(SUPPLY_CATALOG[id].name)}" aria-describedby="orders-stock-${id}" disabled>Use</button></div>`;
  return `<div data-orders-utility class="orders-supply-utility">
    <p class="tiny muted">Uses one item from shared stock. Boosts are manual, and will not refresh automatically.</p>
    ${orderGroups.map(([name,ids])=>`<fieldset><legend>${name}</legend><div>${ids.map(item).join('')}</div></fieldset>`).join('')}
    <p class="tiny" role="status"></p></div>`;
}
