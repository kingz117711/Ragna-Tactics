import {CARDS} from './data.js';
import {cardStarLabel,looseCardStacks} from './card-stars.js';
import {CARD_DECKS, ALBUM_STAT_CAP, albumDepositTotals, albumDepositValue, albumState, deckRank} from './card-album.js';

const depositLabels={atk:'ATK',matk:'MATK',guard:'DEF and MDEF'};
const bonusText=(d,rank)=>`+${d.values[rank]}${d.suffix} ${d.label}`;

export function cardAlbumMarkup(state,mode,esc) {
  const {inventory}=state;
  const album=albumState(inventory);
  const tab=(id,label)=>`<button type="button" class="codex-subtab ${mode===id?'is-on':''}" data-album-tab="${id}" aria-pressed="${mode===id}">${label}</button>`;
  const top=`<div class="codex-subtabs" role="group" aria-label="Card Album sections">${tab('deposits','Deposits')}${tab('decks','Decks')}</div>`;
  const image=id=>`<img class="gear-icon" src="${esc(CARDS[id].icon || CARDS[id].art)}" alt="" width="24" height="24" loading="lazy">`;
  const stock=(id,type,deckId,disabled)=> {
    const stacks=looseCardStacks(inventory,id);
    if (!stacks.length) return '<small class="muted">No loose copy</small>';
    const select=stacks.map(({stars,count})=>`<option value="${stars}">${cardStarLabel(stars)} · ×${count}${type==='deposit'?' · +'+albumDepositValue(CARDS[id],stars).value+' '+depositLabels[albumDepositValue(CARDS[id],stars).stat]:''}</option>`).join('');
    return `<label><span class="tiny muted">Card rank</span><select data-album-rank aria-label="${esc(CARDS[id].name)} rank">${select}</select></label>
      <button type="button" data-album-action="${type}" data-card="${esc(id)}" data-deck="${deckId}" ${disabled?'disabled':''}>${type==='deposit'?'Deposit':'Insert'}</button>`;
  };
  const stored=(id,stars,type,deckId,disabled,bonus='')=>`<strong>${cardStarLabel(stars)}${bonus}</strong>
    <button type="button" data-album-action="${type}" data-card="${esc(id)}" data-deck="${deckId}" ${disabled?'disabled':''}>Withdraw</button>`;
  if (mode==='deposits') {
    const disabled=state.characters.some(c=>c.mapId), totals=albumDepositTotals(inventory);
    const ids=[...new Set([...Object.keys(album.deposits), ...Object.keys(inventory.cards || {}), ...Object.keys(inventory.rankedCards || {})])].filter(id=>Object.hasOwn(CARDS,id) && (Object.hasOwn(album.deposits,id) || looseCardStacks(inventory,id).length)).sort((a,b)=>CARDS[a].name.localeCompare(CARDS[b].name));
    const rows=ids.map(id=>{
      const present=Object.hasOwn(album.deposits,id), stars=album.deposits[id], item=albumDepositValue(CARDS[id],stars);
      return `<article class="inventory-row card-album-entry" data-album-line><div class="ro-card-title-row">${image(id)}<strong>${esc(CARDS[id].name)}</strong></div>
        <div class="gear-slot-actions card-album-actions">${present?stored(id,stars,'withdraw','',disabled,' · +'+item.value+' '+depositLabels[item.stat]):stock(id,'deposit','',disabled)}</div></article>`;
    }).join('');
    return top+`<section class="codex-section"><h3 tabindex="-1" data-album-heading>Deposited Cards</h3><p>Store one loose copy of each card for small bonuses across your roster. You can withdraw it at the same rank. These copies cannot also be equipped, upgraded, or used in a deck.</p>
      <p>${Object.entries(depositLabels).map(([id,name])=>`${name} +${totals[id]} / ${ALBUM_STAT_CAP}`).join(' · ')}</p>
      ${disabled?'<p class="muted">Return all adventurers to camp to manage deposits.</p>':''}
      ${rows||'<p class="muted">No loose cards yet. Cards collected in battle can be deposited here.</p>'}</section>`;
  }
  const sections=CARD_DECKS.map(d=>{
    const slots=album.decks[d.id] || {}, rank=deckRank(inventory,d), party=state.parties.find(p=>p.cardDeck===d.id);
    const busy=id=>state.characters.some(c=>c.partyId===id && c.mapId);
    const members=id=>state.characters.some(c=>c.partyId===id);
    const parties=state.parties.filter(p=>!party && members(p.id) && !busy(p.id));
    const partyControls=party
      ? `<div class="gear-slot-actions card-album-actions"><strong>Active: ${esc(party.name)}</strong><button type="button" data-album-action="deploy" data-party="${esc(party.id)}" ${busy(party.id)?'disabled':''}>Undeploy</button></div>`
      : rank!==null && parties.length
        ? `<div class="gear-slot-actions card-album-actions" data-album-line><label><span class="tiny muted">Deploy with</span><select data-album-party aria-label="Party for ${esc(d.name)}">${parties.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label><button type="button" data-album-action="deploy" data-deck="${d.id}">Activate</button></div>`
        : rank!==null ? '<p class="muted">Form a party and return it to camp to activate this deck.</p>' : '';
    return `<section class="codex-section"><h3><span>${d.name}</span><small>${rank===null?`${Object.keys(slots).length} / ${d.cards.length} cards`:cardStarLabel(rank)+' · '+bonusText(d,rank)}</small></h3>
      <p>${d.values.map((v,i)=>`${cardStarLabel(i)} ${bonusText(d,i)}`).join(' · ')}</p>
      ${d.cards.map(id=>`<article class="inventory-row card-album-entry" data-album-line><div class="ro-card-title-row">${image(id)}<strong>${esc(CARDS[id].name)}</strong></div><div class="gear-slot-actions card-album-actions">
        ${Object.hasOwn(slots,id)?stored(id,slots[id],'unassign',d.id,party && busy(party.id)):stock(id,'assign',d.id,party && busy(party.id))}</div></article>`).join('')}
      ${partyControls}</section>`;
  }).join('');
  return top+`<section class="codex-section"><h3 tabindex="-1" data-album-heading>Card Decks</h3><p>Insert the listed cards to complete a deck. The lowest card rank sets its bonus. Activate one completed deck per party at camp; an inserted copy is not available for other uses. Activating a new deck replaces the party’s current one.</p></section>`+sections;
}
