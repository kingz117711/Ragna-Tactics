// One comparison for the Bag, Gear, and Auto Gear. Input is computed combat stats.
export function gearStatDeltaMarkup(before, after) {
  const parts = [['atk','ATK'],['matk','MATK'],['skillBonus','Skill Power'],['def','DEF'],['mdef','MDEF'],['aspd','ASPD'],['hitScore','HIT'],['fleeScore','FLEE'],['hp','HP'],['sp','SP'],['range','Range'],['footwearWalkPct','Footwear walk speed'],['accessoryWalkPct','Accessory move speed'],['skillDamagePct','Damaging skills'],
    ['basicPct','Basic attacks'],['areaPct','Area skills'],['strikePct','Strike skills'],['bossPct','Boss damage'],
    ['enchantPhysicalDamagePct','Physical damage'],['castCutPct','Cast time reduction']].map(([id,label])=>{
    const delta = Math.round(((after[id] || 0) - (before[id] || 0))*100)/100;
    return delta ? `<span class="${delta > 0 ? 'gain' : 'loss'}">${label} ${delta > 0 ? '+' : ''}${delta}${id.endsWith('Pct')?'%':''}</span>` : '';
  }).filter(Boolean);
  for(const id of ['str','agi','vit','int','dex','luk']){
    const delta=after.roAttributes?.[id]?.bonus-before.roAttributes?.[id]?.bonus;
    if(delta)parts.push(`<span class="${delta>0?'gain':'loss'}">${id.toUpperCase()} ${delta>0?'+':''}${delta}</span>`);
  }
  if(before.signature!==after.signature){
    for(const [t,sign] of [[before.signature,-1],[after.signature,1]]){
      if(t?.skillPct)parts.push(`<span class="${sign>0?'gain':'loss'}">${t.name} skills ${sign>0?'+':''}${sign*t.skillPct}%</span>`);
    }
  }
  const percentStats = [
    ['crit', 'Crit chance'], ['criticalHitMultiplier', 'Crit damage'],
    ['skillCritChance', 'Skill crit chance'], ['magicDamageMultiplier', 'Magic damage'],
    ['healingMultiplier', 'Healing'], ['healingReceivedMultiplier','Healing received'],
  ];
  for (const [id,label] of percentStats) {
    if (!Number.isFinite(before[id]) || !Number.isFinite(after[id])) continue;
    // Chances are percentage-point changes. Multipliers compare the actual
    // outcome with the old loadout (e.g. 1.50× → 1.77× is +18% crit damage).
    const ratio = id.endsWith('Multiplier') && before[id]>0 ? before[id] : 1;
    const delta = Math.round((after[id] - before[id]) / ratio * 1000) / 10;
    if (delta) parts.push(`<span class="${delta > 0 ? 'gain' : 'loss'}">${label} ${delta > 0 ? '+' : ''}${delta}%</span>`);
  }
  if (Number.isFinite(before.regen) && Number.isFinite(after.regen)) {
    const delta = Math.round((after.regen - before.regen) * 100) / 100;
    if (delta) parts.push(`<span class="${delta > 0 ? 'gain' : 'loss'}">SP recovery ${delta > 0 ? '+' : ''}${delta}/s</span>`);
  }
  if (before.castTime !== undefined && after.castTime !== undefined) {
    const castDelta = Math.round((after.castTime - before.castTime) * 100) / 100;
    if (castDelta) parts.push(`<span class="${castDelta < 0 ? 'gain' : 'loss'}">Cast ${castDelta > 0 ? '+' : ''}${castDelta}s</span>`);
    else if (!before.instantCast && after.instantCast) parts.push('<span class="gain">⚡ Instant Cast!</span>');
  }
  return parts.join('') || '<span>No change in primary combat stats</span>';
}
