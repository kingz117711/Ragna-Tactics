// Cloud checkpoint format adapter for the Tower settlement. It deliberately
// refuses readers that cannot preserve the account's current optional data.
import {GEAR_ITEMS} from '../../src/data.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';
import {encodeCloudEnvelope} from '../../src/save-compression.js';
import {hasTavernPrefix,hasTavernState,tavernRowMarker,unwrapTavernRow} from '../../src/tavern-save-protocol.js';
import {hasFieldCardPrefix,retainFieldCardGeneration,FIELD_CARD_ROW_PREFIX} from '../../src/field-card-save-generation.js';
import {GEAR_ENCHANT_ROW_PREFIX,protectedGearEnchantState} from '../../src/gear-enchant-save.js';
import {needsMixedEnchantReader,ENCHANT_MATERIAL} from '../../src/gear-enchant-rules.js';
import {needsArmoryReader} from '../../src/armory-save-admission.js';
import {hasJobCatchUp,CATCH_UP_FIELD_PREFIX,CATCH_UP_GEAR_PREFIX} from '../../src/job-catch-up-protocol.js';
import {isReservedMvpReward} from '../../src/mvp-reward-catalog.js';
import {applyTowerPayout} from './apply-payout.js';

const MAX_BYTES=2_000_000, encoder=new TextEncoder();
const gzipPrefix='rt-gzip-v1:';
const prefixOf=raw=>unwrapTavernRow(raw).match(/^rt-card-v[^:]+:/)?.[0]??'';
export function towerCloudSaveAdapter({readEnvelope,capabilities,forgeGear=false,armoryGear=false,plainDrops=false}){
  if(typeof readEnvelope!=='function'||!capabilities)throw TypeError('Missing Tower save adapter configuration');
  return {
    async readCompatibleSave(current){
      const raw=current.envelope;
      if(!capabilities.gearEnchant||!capabilities.card||!capabilities.checkpoint||
        (hasTavernPrefix(raw)&&!capabilities.tavern)||(hasFieldCardPrefix(raw)&&!capabilities.fieldCard))return null;
      try{
        const original=await readEnvelope(raw);
        if(original?.format!=='ragna-tactics'||!Number.isSafeInteger(original.savedAt)||
           !original.state||!protectedGearEnchantState(original.state,GEAR_ITEMS))return null;
        if((hasTavernState(original.state)&&!capabilities.tavern)||
           (hasJobCatchUp(original.state)&&!capabilities.catchUp)||
           (needsArmoryReader(original.state)&&!capabilities.armory)||
           (needsMixedEnchantReader(original.state,GEAR_ITEMS)&&!capabilities.mixedEnchant))return null;
        const state=decodeSave(JSON.stringify(original),original.savedAt).state;
        return {state,original,raw,forgeGear,armoryGear,plainDrops};
      }catch{return null;}
    },
    async buildCompatibleSave({current,proof,decoded,grants}){
      const out=applyTowerPayout(decoded.state,proof,grants);
      if(!out||!protectedGearEnchantState(out.state,GEAR_ITEMS))return null;
      const newDust=out.delivered.some(x=>x.type==='material'&&x.id===ENCHANT_MATERIAL);
      const newProtectedCard=out.delivered.some(x=>x.type==='card'&&isReservedMvpReward(x.id));
      const old=prefixOf(decoded.raw),field=hasFieldCardPrefix(decoded.raw);
      const newProtectedAward=newDust||newProtectedCard;
      let generation=newProtectedAward?retainFieldCardGeneration(decoded.raw,GEAR_ENCHANT_ROW_PREFIX):old;
      if(hasJobCatchUp(out.state)&&newProtectedAward)generation=field?CATCH_UP_FIELD_PREFIX:CATCH_UP_GEAR_PREFIX;
      if(generation===FIELD_CARD_ROW_PREFIX&&!capabilities.fieldCard)return null;
      if((needsArmoryReader(out.state)&&!capabilities.armory)||
        (needsMixedEnchantReader(out.state,GEAR_ITEMS)&&!capabilities.mixedEnchant))return null;
      const marker=tavernRowMarker(decoded.raw,out.state)+generation;
      const savedAt=Math.max(current.savedAt,decoded.original.savedAt)+1;
      const encoded=encodeSave(out.state,savedAt);
      if(encoder.encode(marker+encoded).byteLength>MAX_BYTES)return null;
      const wasCompressed=unwrapTavernRow(decoded.raw).slice(old.length).startsWith(gzipPrefix);
      const compressed=wasCompressed?await encodeCloudEnvelope(JSON.parse(encoded)):null;
      return {envelope:marker+(compressed?gzipPrefix+compressed.data:encoded),savedAt,delivered:out.delivered,pending:out.pending};
    }
  };
}
