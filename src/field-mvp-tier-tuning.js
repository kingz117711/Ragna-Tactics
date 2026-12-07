// Fixed per encounter, independently disabled pending release review.
// Field and dedicated profiles do not change spawn, drop, timer or unlock rules.
export const FIELD_MVP_TIER_PILOT_ENABLED = true;
const P=(mapId,hp,patternScale,party,vitalityLevel,dedicated=false,outgoingScale=1,contactScale=1,warningCadence=null)=>
  Object.freeze({mapId,hp,patternScale,party,vitalityLevel,dedicated,outgoingScale,contactScale,warningCadence});
const profiles=Object.freeze({
  goldenThiefBugBoss:P('prontera-culvert-4f',2000000,2.6,'3–4',40,false,1,1.85,8.5),
  drake:P('sunken-captain',3000000,1.8,'3–4',60,false,1,1.26,8.5),
  osirisBoss:P('pyramid-dungeon',3100000,2.6,'3–4',62,false,1,1.5,8.5),
  pharaohBoss:P('sphinx-sanctum',4400000,1.0,'4–5',80,false,1,1.18),
  orcLordBoss:P('orc-village',4000000,1.6,'4–5',85,false,1,1),
  darkLord:P('glast-churchyard',9500000,1.8,'4–5',94,false,1,1.23,8.5),
  eddgaBoss:P('forest-ridge',15000000,3.0,'4–5',105,false,1+1.4*6/25,1.48,8.5),
  ifrit:P('thor-volcano',55000000,2.8,'4–5',120,false,1+1.4*17/25,1.15),
  detaleBoss:P('abyss-lake',48500000,1.95,'4–5',125,false,1+1.4*19/25,1.20),
  gloomUnderNight:P('rachel-inner',125000000,2.3,'5; geared 4',135,false,2.4+2.1*2/10,2.05,7),
  baphomet:P('arena',1550000,4.4,'3–4',32,true,1,1.10),
  phreeoni:P('lair',1650000,2.5,'3–4',34,true,1,1.25),
  eremesMvp:P('biolabs-3f',275000000,4.05,'5; geared 4',150,true,5.5,2.1,6.5),
});
export function mvpTierProfile(m){
  if(!FIELD_MVP_TIER_PILOT_ENABLED||!m||!Object.hasOwn(profiles,m.kind))return null;
  const p=profiles[m.kind];
  return p.mapId===m.mapId&&Boolean(m.isFieldMvp)!==p.dedicated?p:null;
}
