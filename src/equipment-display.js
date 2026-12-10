// Groups are presentation only. Equipping still uses a selected copy's original UID.
// Old random rolls no longer affect stats; preserve their presence as a separate label,
// but not the numeric values. Enchant state (including pending rolls and pity) stays distinct.
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'
  ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
export const equipmentVariantKey=instance=>JSON.stringify([
  instance.itemId,instance.refine||0,Boolean(instance.affixes?.length),
  (instance.cards||[]).map((id,i)=>[id,instance.cardStars?.[i]||0]),
  canonical(instance.enchant??null),
  ...['locked','protected','favorite','bound'].map(flag=>instance[flag]??null)
]);
export function groupEquipmentCopies(entries, instanceFor=entry=>entry) {
  const groups=new Map();
  for(const entry of entries){
    const key=equipmentVariantKey(instanceFor(entry));
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(entry);
  }
  return [...groups.values()];
}
export function equipmentPage(requested,total,size){
  return Math.max(0,Math.min(requested||0,Math.ceil(total/size)-1));
}
