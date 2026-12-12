import {statSuffix} from './gear-traits.js';
// Presentational workstations. Existing commands still own prices and writes.
const x=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const image=(src,size=40)=>src?`<img src="${x(src)}" width="${size}" height="${size}" alt="">`:`<span class="craft-item-placeholder" aria-hidden="true"></span>`;
const count=n=>Number(n||0).toLocaleString('en-US');
export function workstation({name,owner,picker,detail}) {
  return `<div class="station-ledger">${owner}</div><div class="craft-desk">
    <aside class="craft-library" aria-label="${x(name)} selection">${picker}</aside>
    <section class="craft-detail" aria-label="${x(name)} details">${detail}</section>
  </div>`;
}
const statsRows=(roll,label)=>Array.from({length:3},(_,i)=>{
  const line=roll?.lines[i];
  return `<li class="affix-line"><span>${line?x(label(line.stat)):`Attribute ${i+1}`}</span><strong>${line?`+${line.value}${statSuffix(line.stat)}`:'—'}</strong></li>`;
}).join('');
export function enchantWorkbench({item,preview,dust,cost,action,claim='',status='',statLabel}) {
  if(!preview)return `<div class="craft-empty"><h3>Select equipment</h3><p>Choose an item to see its current enchantments, possible stats and roll cost.</p></div>${claim}`;
  const {applied,proposed,normal,specials,sets,chancePercent,untilGuarantee,losesSpecial}=preview;
  const pools=preview.focuses||[{id:'default',name:'Default',normal,specials}];
  const focus=pools.find(f=>f.id===preview.selectedFocus)||pools[0];
  const info=(pool,body)=>`<div data-focus-info="${x(pool.id)}" ${pool===focus?'':'hidden'}>${body}</div>`;
  const bonus=(k,n)=>`${x(statLabel(k))} +${n}${statSuffix(k)}`;
  const effects=roll=>roll?.label?`<strong>${x(roll.label)}</strong><small>${Object.entries(roll.effects).map(([k,n])=>`${x(statLabel(k))} +${n}${statSuffix(k)}`).join(' · ')}</small>`:'<span>No special enchant</span>';
  const pane=(title,roll,sub)=>`<section class="affix-card"><h4>${title}</h4><p>${sub}</p><ul>${statsRows(roll,statLabel)}</ul><div class="affix-special${roll?.label?' has-special':''}">${effects(roll)}</div></section>`;
  return `<section class="enchant-desk" data-forge-enchant-preview data-pending-roll="${!!proposed}">
    <header class="craft-item"><div class="craft-item-art">${image(item.icon,44)}</div><div><p class="craft-kicker">${x(item.slot)}</p><h3 class="camp-forge-item-name">${x(item.name)}</h3><p>${x(item.context)}</p></div></header>
    ${proposed?'':`<div class="enchant-focus">
      <label>Enchant focus <select data-enchant-focus data-uid="${x(preview.uid)}">${pools.map(v=>`<option value="${x(v.id)}" ${v===focus?'selected':''}>${x(v.name)}</option>`).join('')}</select></label>
      <div aria-live="polite">${pools.map(v=>info(v,`<strong>Roll 3 of ${v.normal.length}</strong> · ${v.normal.map(o=>x(statLabel(o.stat))).join(' · ')}`)).join('')}</div>
    </div>`}
    <div class="affix-compare">
      ${pane('Current enchant',applied,applied?'Active on this item':'No enchants applied')}
      ${pane('New roll',proposed,proposed?'Not applied yet':'Roll to preview your result')}
    </div>
    <p class="enchant-odds"><strong>${chancePercent}% special line</strong><span>Guaranteed within ${untilGuarantee} paid roll${untilGuarantee===1?'':'s'}</span></p>
    ${losesSpecial?'<p class="craft-warning">The new roll has no special enchant. Apply it to remove the current fourth line, or keep your current roll.</p>':''}
    <footer class="enchant-decision"><div><strong>${count(dust)} Dust owned</strong>${cost?`<small>${count(cost)} Dust per roll</small>`:''}</div><div>${action}</div></footer>
    ${status?`<p class="craft-note">${x(status)}</p>`:''}
    <details class="craft-reference"><summary>Possible enchants &amp; guarantee</summary>
      <p>Each roll includes at least one primary stat. Choose Attributes for three primary stats. The equipment level sets the ranges. Each roll has a ${chancePercent}% chance of a special fourth line, guaranteed within ${untilGuarantee} paid roll${untilGuarantee===1?'':'s'} on this item. Type and rank are random.</p>
      ${pools.map(v=>{
        const lines=v.normal.map(o=>`<li>${x(statLabel(o.stat))} +${o.range[0]} to +${o.range[1]}${statSuffix(o.stat)}</li>`).join('');
        const ranks=v.specials.map(o=>`<li><strong>${x(o.label||o.name)}</strong> · ${Object.entries(o.effectsPerRank||{}).map(([k,n])=>bonus(k,n)).join(' · ')} per rank</li>`).join('');
        const body=`<strong>${x(v.name)}</strong><ul>${lines}</ul>Special · Rank 1–4<ul>${ranks}</ul>`;
        return proposed?body:info(v,body);
      }).join('')}
    </details>
    ${sets.length?`<details class="craft-reference"><summary>Equipment sets</summary><ul>${sets.map(({set,active,detail,pieces})=>`<li><strong>${x(set.name)}</strong> · ${active?'Active':'Not active'}<br>${x(detail)}<br>${x(pieces)}</li>`).join('')}</ul><p>Enchanting does not change set bonuses.</p></details>`:''}
    ${claim}
  </section>`;
}
export function insigniaLibrary(recipes, selected, query) {
  const row=r=>`<button type="button" class="insignia-choice" data-insignia-pick="${x(r.id)}" data-recipe-name="${x(r.name)}" aria-pressed="${r.id===selected?.id}">${image(r.icon,32)}<span><strong>${x(r.name)}</strong><small>${r.ready?'Ready to craft':`${r.met}/${r.ingredients.length} materials ready`}</small></span></button>`;
  return `<label class="workshop-search" for="recipe-search">Find an insignia</label><input id="recipe-search" type="search" value="${x(query)}" placeholder="Search recipes" autocomplete="off">
    <div class="insignia-list">${recipes.map(row).join('')}</div><p hidden id="recipe-empty" role="status">No insignias match.</p>`;
}
export function insigniaDetail(r) {
  if(!r)return '<div class="craft-empty"><h3>Select an insignia</h3><p>Choose a recipe to see what it does and what you need to craft it.</p></div>';
  return `<header class="craft-item"><div class="craft-item-art">${image(r.icon,48)}</div><div><p class="craft-kicker">Insignia recipe</p><h3>${x(r.name)}</h3><p>${x(r.description)}</p></div></header>
    <h4 class="craft-caption">Materials required</h4>
    <ul class="insignia-materials">${r.ingredients.map(({name,icon,qty,have,sources})=>`<li>${image(icon,26)}<div><strong>${x(name)}</strong>${sources.length?`<small>${x(sources.slice(0,2).join(' · '))}${sources.length>2?` · +${sources.length-2} more`:''}</small>`:''}</div><span class="${have>=qty?'is-met':'is-short'}">${count(have)} / ${count(qty)}</span></li>`).join('')}</ul>
    <footer class="enchant-decision"><div><strong>${count(r.price)} Zeny</strong><small>${count(r.owned)} already owned · ${r.ready?'Ready to craft':'Requirements not met'}</small></div><button class="primary" type="button" data-forge="${x(r.id)}" ${r.ready?'':'disabled'}>Craft insignia</button></footer>`;
}
