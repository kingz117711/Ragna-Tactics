import {FUTURE_MVP_CARDS as cards,futureMvpDescription} from './mvp-card-effects.js';
// One in one hundred for server-settled repeat MVP card draws.
export const MVP_SERVER_CARD_ROLL_SCALE=100;
export const isReservedMvpReward=id=>Object.hasOwn(cards,id);
export const soloMvpCardSources=Object.freeze({
 baphomet:Object.freeze({mapId:'arena',field:false}),
 drake:Object.freeze({mapId:'sunken-captain',field:true}),
 eremesMvp:Object.freeze({mapId:'biolabs-3f',field:false}),
 gloomUnderNight:Object.freeze({mapId:'rachel-inner',field:true}),
 ifrit:Object.freeze({mapId:'thor-volcano',field:true}),
 thanatos:Object.freeze({mapId:'thanatos-tower',field:false}),
});
export function installSoloMvpCards(registry){
 for(const [id,{roId,name,slotLabel}] of Object.entries(cards)){
  if(!Object.hasOwn(registry,id))registry[id]={roId,name,mvp:true,slotLabel,description:futureMvpDescription(id,0),atk:0,def:0,art:'/assets/card-art/'+id+'.png'};
 }
}
