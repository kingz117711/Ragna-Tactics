// Isolated, illustrative policy model. Not connected to the game or UI.
// Percentages, skill cost and 60s cooldown are test candidates, not approved.
export const MANUAL_MVP_COOLDOWN=60;
export const REVIVE_HP_FRACTION=.3;
export function manualRevive(target,now,{mvpActive=false}={}){
 if(target.hp>0||target.status!=='down'||!target.mapId)return false;
 if(mvpActive&&now<(target.lastMvpManualRevive??-Infinity)+MANUAL_MVP_COOLDOWN)return false;
 target.hp=Math.max(1,Math.ceil(target.maxHp*REVIVE_HP_FRACTION));target.status='farming';
 if(mvpActive)target.lastMvpManualRevive=now;
 return true;
}
export function supportRevive(caster,target,now){
 if(caster.hp<=0||caster.status==='down'||target.hp>0||target.status!=='down')return false;
 if(!caster.partyId||caster.partyId!==target.partyId||!caster.mapId||caster.mapId!==target.mapId)return false;
 if(!caster.knowsRevive||caster.sp<40||now<(caster.nextReviveAt??0))return false;
 if(Math.hypot(caster.x-target.x,caster.y-target.y)>8)return false;
 caster.sp-=40;caster.nextReviveAt=now+45;target.hp=Math.max(1,Math.ceil(target.maxHp*REVIVE_HP_FRACTION));target.status='farming';return true;
}
