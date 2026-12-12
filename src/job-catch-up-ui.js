import {JOBS,jobNeed} from './data.js';
const esc=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export function catchUpControls(c,{enabled=true}={}){
 const ledger=c?.jobCatchUp,stages=Object.entries(ledger?.stages??{});
 if(!stages.length)return '';
 return `<section class="skill-training-tools" aria-label="Earlier-job catch-up"><div class="skill-tools-head"><div><strong>Earlier-job catch-up</strong><small>Direct Job EXP here to earn missing earlier-job points. Current job EXP pauses; unused EXP returns to your current job at the cap.</small></div></div>
 ${!enabled?'<p class="tiny">Connect to a compatible game session to change catch-up training.</p>':''}
 ${stages.map(([id,row])=>{
   const label=esc(JOBS[id]?.name??id),active=ledger.selected===id,cap=JOBS[id]?.jobLevelCap??row.level;
   const progress=row.level<cap?`${Math.floor(row.exp)} / ${jobNeed(row.level,id)} Job EXP`:'Complete';
   return `<div class="skill-tools-actions"><strong>${label} · Job Lv. ${row.level}/${cap}</strong><span class="tiny">${progress} · ${row.points} ${label} point${row.points===1?'':'s'} available</span>
   ${row.level<cap?`<button type="button" data-catchup-select="${esc(id)}" data-catchup-active="${active}" ${enabled?'':'disabled'}>${active?'Pause catch-up':'Train '+label}</button>`:''}
   ${row.buildId?`<button type="button" data-catchup-auto="${esc(id)}" data-catchup-enabled="${row.auto?'true':'false'}" ${enabled?'':'disabled'}>Auto training ${row.auto?'on':'off'}</button>`:''}</div>`;
 }).join('')}
 <small>Spend earlier-job points with the separate “Earlier +” button in that job’s skill tree. Current-job points are separate. Full skill reset is available after catch-up is complete and its points are spent.</small></section>`;
}
