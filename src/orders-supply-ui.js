const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const pct = value => Math.min(95,Math.max(0,Math.round((Number(value)||0)*100)));

export function ordersSupplyMarkup({hp,sp,tools='',saved=null}) {
  const control = (key,label,data) => {
    const value = pct(data.threshold);
    return `<label class="tactics-setting" for="orders-${key}-threshold">
      <span>${label}<output for="orders-${key}-threshold">${value}%</output></span>
      <input type="range" id="orders-${key}-threshold" name="${key}" min="0" max="95" step="5" value="${value}">
      <small>${esc(data.note)} · ${Number(data.count)||0} available</small></label>`;
  };
  return `<div class="orders-supply-panel">
    <form id="orders-supply-form">
      <p class="tiny muted">Use a potion below the chosen threshold. Set either to 0% to turn it off. These settings apply only to the selected adventurer.</p>
      <div class="orders-supply-thresholds">${control('hp','HP potion below',hp)}${control('sp','SP potion below',sp)}</div>
      <div class="orders-supply-actions"><button type="button" data-modal-action="orders-supply-close">Close</button><button type="submit" class="primary">Save Auto Potions</button></div>
    </form>${tools}${saved ? `<p role="status" class="tiny">${esc(saved)}</p>` : ''}</div>`;
}
