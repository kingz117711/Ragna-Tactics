// Disposable player-facing preview fixture. Only the preview-host startup
// route imports this module. It never reads or writes an account checkpoint.
import {addGearToBag,command,createGame,stats} from './sim.js';
import {CARDS} from './data.js';
import {TRAVEL_PACK_PROTOCOL,setSupplyStock} from './travel-supplies.js';

export function createUiPolishPreview(){
  const state=createGame(235),[field,camp]=state.characters;
  Object.assign(field,{job:'assassinCross',level:89,jobLevel:50,buildId:'assassin-katar',
    skills:{double_attack:5,sonic_blow:4,soul_destroyer:4,edp:1},activeSkill:'sonic_blow',activeSkills:['sonic_blow']});
  Object.assign(camp,{job:'highPriest',level:88,jobLevel:30,skills:{heal:8,blessing:5},activeSkill:'heal',activeSkills:['heal']});
  for(const c of [field,camp]){const m=stats(c);c.hp=m.hp;c.sp=m.sp;}
  const katar=addGearToBag(state,'unity_katar_28011');
  command(state,{type:'gear-equip',ids:[field.id],uid:katar.uid,item:katar.itemId,slot:'weapon'});
  for(let i=0;i<82;i++){
    addGearToBag(state,'meteo_plate_armor_2364',i%2?[{id:'vital',value:15+i%6}]:[]);
  }
  for(let i=1;i<=20;i++)addGearToBag(state,'unity_katar_28011').refine=i;
  for(const id of Object.keys(CARDS).slice(0,56))state.inventory.cards[id]=3;
  Object.assign(state.inventory.items,{oridecon:224,elunium:622,bradium:3,red_potion:40,blue_potion:12});
  setSupplyStock(state.inventory,'windstep',10);
  command(state,{type:'supply-transfer',ids:[field.id],item:'windstep',quantity:2,travelPackProtocol:TRAVEL_PACK_PROTOCOL});
  state.inventory.zeny=800000;
  field.autoBattle.enabled=false;
  command(state,{type:'deploy',ids:[field.id],mapId:'meadow'});
  command(state,{type:'supply-use',ids:[field.id],item:'windstep',travelPackProtocol:TRAVEL_PACK_PROTOCOL});
  return state;
}
