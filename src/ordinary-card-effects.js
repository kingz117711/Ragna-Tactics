import {scaledCardEffect} from './card-stars.js';
import TABLE from './regular-cards-runtime.json' with {type:'json'};
export const ORDINARY_DAMAGE_CAP_PCT=35;
export const ORDINARY_RESISTANCE_CAP_PCT=55;
const empty=Object.freeze({rules:[],stats:{}});
const cache=new Map();
export const cleanEnum=x=>typeof x==='string'?(x.replace(/^(RC2|RC|Ele|Size|Class|Eff|IG)_/,'').toLowerCase().replace(/_/g,'').replace(/^dark$/,'shadow').replace(/^demihuman$/,'human')):x;
const flatRules={
 'stats.str':'str','stats.agi':'agi','stats.vit':'vit','stats.int':'int','stats.dex':'dex','stats.luk':'luk',
 'stats.atk':'atk','stats.matk':'matk','stats.def':'def','stats.mdef':'mdef','stats.hp':'hp','stats.sp':'sp',
 'stats.hitScore':'hitScore','stats.fleeScore':'fleeScore','stats.perfectDodge':'perfectDodge',
 'stats.critChance':'critPct','rates.maxHpPct':'hpPct','rates.maxSpPct':'spPct',
 'rates.attackSpeedPct':'speedPct','rates.critDamagePct':'critDamagePct',
 'rates.hpRegenPct':'hpRegenPct','rates.spRegenPct':'spRegenPct','rates.matkPct':'matkPct',
 'rates.variableCastTimePct':'castPct','flags.regenMask':'regenMask','flags.noCastCancel':'noCastCancel',
 'onKill.hp':'killHp','onKill.zeny':'killZeny','adapt.healPct':'healPct','adapt.travelPct':'travelPct','adapt.movingGuardPct':'movingGuardPct','adapt.followUpPct':'followUpPct','adapt.guardChance':'guardChance',
};
const statDisplay={healPct:'% ally healing',travelPct:'% return-to-camp cast time',movingGuardPct:'% less damage while moving without a target',followUpPct:'% chance of a follow-up normal strike',guardChance:'% chance to guard an ordinary physical strike',str:'STR',agi:'AGI',vit:'VIT',int:'INT',dex:'DEX',luk:'LUK',atk:'ATK',matk:'MATK',def:'DEF',mdef:'MDEF',hp:'Max HP',sp:'Max SP',hitScore:'HIT',fleeScore:'FLEE',perfectDodge:'Perfect Dodge',critPct:'% crit chance',hpPct:'% Max HP',spPct:'% Max SP',speedPct:'% attack speed',critDamagePct:'% crit damage',hpRegenPct:'% HP recovery',spRegenPct:'% SP recovery',matkPct:'% MATK',castPct:'% cast time',killHp:' HP on kill'};
export const normalIds=()=>Object.keys(TABLE.cards??TABLE);
const cardRow=id=>(TABLE.cards??TABLE)[id];
const cardsIn=c=>[...Object.values(c.gear||{}).flatMap(g=>(g?.cards||[]).map((id,index)=>[id,g.refine||0,g.cardStars?.[index]||0])),...(c.card?[[c.card,0,c.cardStars||0]]:[])];
const matchedRefine=(r,ref)=>r.conditional?.minRefine!=null?ref>=r.conditional.minRefine:r.conditional?.maxRefine!=null?ref<=r.conditional.maxRefine:true;
const jobFamilies={thief:['thief','assassin','assassinCross','guillotineCross','rogue','stalker','shadowChaser'],mage:['mage','wizard','highWizard','warlock','sage','scholar','sorcerer'],swordsman:['swordsman','knight','lordKnight','runeKnight','crusader','paladin','royalGuard']};
function specialStats(id,ref,c,s,stars){
 const add=(k,n)=>{if(n)s[k]=(s[k]||0)+scaledCardEffect(n,stars);};
 const job=Object.keys(jobFamilies).find(k=>jobFamilies[k].includes(c.job));
 if(id==='nineTail'){add('agi',2);if(ref>=9)add('fleeScore',20);}
 if(id==='kapha'&&ref<6)add('mdef',8);
 if(id==='arclouse'&&ref<6){add('def',2);add('mdef',3);}
 if(id==='wildRose'){add('agi',1);if(job==='thief')add('perfectDodge',5);}
 if(id==='kingDramoh'){add('str',2);if(job==='swordsman')add('str',Math.floor(ref/3));}
 if(id==='mobster'){add('critDamagePct',15);if(job==='thief')add('critPct',4);}
 if(id==='chungE'){add('luk',ref-5);add('critPct',Math.min(ref,10));}
 if(id==='cendrawasih'){add('int',2);if(job==='mage')add('int',Math.floor(ref/3));}
 if(id==='acidus'){add('hpPct',ref<=4?8:4);add('spPct',ref<=4?8:4);if(ref<=4){add('hpRegenPct',5);add('spRegenPct',5);}}
 if(id==='dameSentinel')add('dex',Math.floor((c.attributes?.vit||0)/18));
 if(id==='egni')add('str',Math.floor((c.attributes?.int||0)/18));
 if(id==='desperoThanatos')add('int',ref-6);
 if(id==='odiumThanatos')add('agi',ref-5);
 if(id==='seyren')add('str',ref-6);
 if(id==='kathryne'){add('castPct',-ref);if(ref>=9)add('matkPct',2);}
}
// Scale only numeric magnitudes in explicitly supported runtime actions.
// Do not scale IDs, refine gates, skill levels or economy/drop tables.
function rankedRule(r,stars){
 const args=r.args;
 const pos=/^(target\.|incoming\.|skill\.damagePctById|items\.healPctByItem|onKill\.spByRace)/.test(r.kind)?1
   : /^status\./.test(r.kind)?1
   : /^proc\./.test(r.kind)?2
   : ['rates.rangedPhysicalDamagePct','rates.incomingRangedPhysicalResistancePct'].includes(r.kind)?0
   : r.kind==='rates.variableCastTimePct'&&args.length===2?1:-1;
 if(pos<0||!Number.isFinite(args[pos]))return r;
 return {...r,args:args.map((v,i)=>i===pos?scaledCardEffect(v,stars):v)};
}
const scaledFlat=(field,a,stars)=>scaledCardEffect(field==='hp'?Math.round(a*.22):field==='sp'?Math.round(a*.55):field==='killHp'?Math.round(a*.30):a,stars);
export function ordinaryCardProfile(c){
 const entries=cardsIn(c).filter(([id])=>cardRow(id));
 if(!entries.length)return empty;
 const key=[c.job,c.attributes?.vit||0,c.attributes?.int||0,c.attributes?.dex||0,...entries.map(x=>x.join(':')).sort()].join('/');
 if(cache.has(key))return cache.get(key);
 const stats={},rules=[];
 for(const [id,refine,stars] of entries){
   specialStats(id,refine,c,stats,stars);
   if(id==='rybio')rules.push({kind:'status.onHitChance10000',args:['Eff_Stun',scaledCardEffect((c.attributes?.dex||0)>=77?900:300,stars)]});
   for(const r of (cardRow(id).rules||[])){
     if(!matchedRefine(r,refine))continue;
     const [a,b]=r.args, field=flatRules[r.kind];
     if(field&&r.args.length===1&&Number.isFinite(a)){
      const value=field==='regenMask'||field==='noCastCancel'||field==='killZeny'?a:scaledFlat(field,a,stars);
      if(field==='regenMask')stats[field]=(stats[field]||0)|value;
      else stats[field]=(stats[field]||0)+value;
     }else rules.push(rankedRule(r,stars));
   }
 }
 if(cache.size>=512)cache.delete(cache.keys().next().value);
 const out={stats,rules};cache.set(key,out);return out;
}
export const ownNormalCard=id=>Boolean(cardRow(id));
const skillIDs={SM_MAGNUM:'magnum_break',TF_THROWSTONE:'throw_stone',MG_FROSTDIVER:'frost_diver',MG_FIREBOLT:'fire_bolt',MG_COLDBOLT:'cold_bolt',MG_LIGHTNINGBOLT:'lightning_bolt',MG_NAPALMBEAT:'napalm_beat',WZ_FIREPILLAR:'fire_pillar',MG_FIREBALL:'fire_ball',WZ_METEOR:'meteor_storm'};
export const cardSkillId=id=>skillIDs[id]||null;
export function bossCardDamageReadout(profile){
 const raw=profile.rules.reduce((sum,r)=>sum+(r.kind==='target.physicalDamageByBossClass'&&cleanEnum(r.args[0])==='boss'?r.args[1]:0),0);
 return {raw,effective:Math.min(ORDINARY_DAMAGE_CAP_PCT,raw),cap:ORDINARY_DAMAGE_CAP_PCT};
}

export function normalAttackFactor(profile,{magic,ranged,element,race,size,monsterId,boss,group,skillId,critical}){
 let sum=0;
 for(const {kind,args:[a,b]} of profile.rules){
  const cmp=cleanEnum(a);
  if(kind==='skill.damagePctById'&&skillId===cardSkillId(a))sum+=b;
  if(magic){if(kind==='target.magicDamageByRace'&&race===cmp)sum+=b;continue;}
  if(kind==='rates.rangedPhysicalDamagePct'&&ranged)sum+=a;
  if((kind==='target.physicalDamageByRace'&&race===cmp)||(kind==='target.physicalDamageByElement'&&element===cmp)||(kind==='target.physicalDamageBySize'&&size===cmp)||(kind==='target.physicalDamageByMonsterId'&&monsterId===a)||(kind==='target.physicalDamageByGroup'&&group===cmp)||(kind==='target.physicalDamageByBossClass'&&((boss&&cmp==='boss')||(!boss&&cmp==='normal'))))sum+=b;
 }
 return Math.max(.55,1+Math.min(ORDINARY_DAMAGE_CAP_PCT,sum)/100);
}
export const normalCritByRace=(profile,race)=>profile.rules.reduce((n,r)=>n+(r.kind==='target.critChanceByRace'&&cleanEnum(r.args[0])===race?r.args[1]/100:0),0);
export function normalIncomingFactor(profile,{ranged,element,race,size,monsterId,beats}){
 let sum=0,armor=null;
 for(const {kind,args:[a,b]} of profile.rules){
  const cmp=cleanEnum(a);
  if(kind==='rates.incomingRangedPhysicalResistancePct'&&ranged)sum+=a;
  if((kind==='incoming.resistanceByRace'&&race===cmp)||(kind==='incoming.resistanceByElement'&&element===cmp)||(kind==='incoming.resistanceBySize'&&size===cmp)||(kind==='incoming.monsterDefenseBonusById'&&monsterId===a))sum+=b;
  if(kind==='armorElement')armor=cmp;
 }
 if(armor){if(armor===element&&armor!=='neutral')sum+=20;else if(beats===armor)sum-=15;}
 return 1-Math.max(-.40,Math.min(ORDINARY_RESISTANCE_CAP_PCT,sum)/100);
}
export const normalSkillCastFactor=(profile,skillId)=>Math.max(.5,1+profile.rules.reduce((n,r)=>n+(r.kind==='rates.variableCastTimePct'&&cardSkillId(r.args[0])===skillId?r.args[1]/100:0),0));
export const normalKillSp=(profile,race)=>profile.rules.reduce((n,r)=>n+(r.kind==='onKill.spByRace'&&cleanEnum(r.args[0])===race?r.args[1]:0),0);
const statusIDs={blind:'blind',stun:'stun',poison:'poison',silence:'silence',curse:'curse',freeze:'freeze',sleep:'sleep',stone:'stone',bleeding:'bleeding',burning:'burning'};
export const nativeCardStatus=x=>statusIDs[cleanEnum(x)]||null;
export function normalHealItemFactor(profile,roId){
 return 1+Math.min(1,profile.rules.reduce((n,r)=>n+(r.kind==='items.healPctByItem'&&r.args[0]===roId?r.args[1]/100:0),0));
}
const signed=x=>x>=0?'+'+x:String(x);
const upper=x=>typeof x==='string'?x.charAt(0).toUpperCase()+x.slice(1):String(x);
// Named targets aren't currently spawned in Ragna Tactics.
const inactiveMonsterTargets={1266:'Aster',1285:'Archer Guardian',1286:'Knight Guardian',1287:'Soldier Guardian',1899:'Sword Guardian',1900:'Archer Guardian'};
const playerOnlyTarget=x=>x==='playerhuman'||x==='playerdoram';
const skillLabel=id=>cardSkillId(id).split('_').map(upper).join(' ');
function rankedSpecialNotes(id,stars,fallback){
 if(stars===undefined)return fallback;
 const v=n=>String(scaledCardEffect(n,stars));
 switch(id){
  case 'nineTail':return [`+${v(2)} AGI; +${v(20)} FLEE at refine +9 and above.`];
  case 'kapha':return [`+${v(8)} MDEF below refine +6.`];
  case 'arclouse':return [`+${v(2)} DEF and +${v(3)} MDEF below refine +6.`];
  case 'wildRose':return [`+${v(1)} AGI; Thief jobs also gain +${v(5)} Perfect Dodge.`];
  case 'kingDramoh':return [`+${v(2)} STR; Swordsman jobs also gain +${v(1)} STR per three refine levels.`];
  case 'mobster':return [`+${v(15)}% crit damage; Thief jobs also gain +${v(4)} points of crit chance.`];
  case 'chungE':return [`LUK changes by (refine minus 5) × ${v(1)}; +${v(1)} point of crit chance per refine, up to +${v(10)} points.`];
  case 'rybio':return [`${v(3)}% chance to stun an ordinary attacker; ${v(9)}% with at least 77 invested DEX.`];
  case 'cendrawasih':return [`+${v(2)} INT; Mage jobs also gain +${v(1)} INT per three refine levels.`];
  case 'acidus':return [`At refine +4 or below: +${v(8)}% Max HP and SP, +${v(5)}% natural recovery. Otherwise +${v(4)}% Max HP and SP.`];
  case 'dameSentinel':return [`+${v(1)} DEX per 18 invested VIT.`];
  case 'desperoThanatos':return [`INT changes by (refine minus 6) × ${v(1)}.`];
  case 'odiumThanatos':return [`AGI changes by (refine minus 5) × ${v(1)}.`];
  case 'egni':return [`+${v(1)} STR per 18 invested INT.`];
  case 'seyren':return [`STR changes by (refine minus 6) × ${v(1)}.`];
  case 'kathryne':return [`Casting time falls by ${v(1)}% per refine. At +9 and above, gain +${v(2)}% MATK.`];
  default:return fallback;
 }
}
export function ordinaryCardDetail(id,stars=undefined){
 const row=cardRow(id);if(!row)return null;
 // Uzhas has two mutually exclusive refine tiers, not additive effects.
 const recognized=[],drops=new Map();
 if(id==='uzhas'){
  const levels=row.rules.map(rule=>stars===undefined?rule:rankedRule(rule,stars));
  const basic=levels.find(rule=>rule.conditional?.maxRefine===8);
  const strong=levels.find(rule=>rule.conditional?.minRefine===9);
  if(basic&&strong)return {effect:signed(basic.args[1])+'% magic damage vs Demon below refine +9; '+signed(strong.args[1])+'% at refine +9 and above.',
   native:row.semantic||row.summary||row.nativeText||'',slot:row.nativeSlot,unsupported:row.unmapped||[]};
 }
 for(const {kind,args:[a,b,c]} of (row.rules||[]).map(r=>(stars===undefined?r:rankedRule(r,stars)))){
  const raw=cleanEnum(a), x=upper(raw);
  if(playerOnlyTarget(raw))continue;
  if(kind==='incoming.monsterDefenseBonusById')continue;
  if(statDisplay[flatRules[kind]]&&b===undefined){const label=statDisplay[flatRules[kind]],shown=stars===undefined?(flatRules[kind]==='hp'?Math.round(a*.22):flatRules[kind]==='sp'?Math.round(a*.55):flatRules[kind]==='killHp'?Math.round(a*.3):a):scaledFlat(flatRules[kind],a,stars);recognized.push(signed(shown)+(label.startsWith('%')?label:' '+label));}
  else if(kind==='rates.rangedPhysicalDamagePct')recognized.push(signed(a)+'% ranged physical damage');
  else if(kind==='rates.incomingRangedPhysicalResistancePct')recognized.push(signed(a)+'% ranged resistance');
  else if(kind==='armorElement')recognized.push(x+' armor: elemental resistance and weakness');
  else if(kind==='target.physicalDamageByBossClass'&&raw==='boss')recognized.push(signed(b)+'% physical damage against MVPs and minibosses. Stacks additively, up to +'+ORDINARY_DAMAGE_CAP_PCT+'% total from ordinary card damage bonuses.');
  else if(kind==='target.physicalDamageByMonsterId')recognized.push(signed(b)+'% physical damage against '+(inactiveMonsterTargets[a]||'its designated target')+' (not currently in Ragna Tactics)');
  else if(kind.startsWith('target.physicalDamageBy')||kind==='target.magicDamageByRace')recognized.push(signed(b)+'% '+(kind.includes('magic')?'magic':'physical')+' damage vs '+x);
  else if(kind.startsWith('incoming.resistanceBy'))recognized.push(signed(b)+'% resistance vs '+x);
  else if(kind==='target.critChanceByRace')recognized.push(signed(b)+'% crit chance vs '+x);
  else if(kind==='skill.damagePctById'&&cardSkillId(a))recognized.push(signed(b)+'% '+skillLabel(a)+' damage'+(b>ORDINARY_DAMAGE_CAP_PCT?' (effective cap: +'+ORDINARY_DAMAGE_CAP_PCT+'%)':''));
  else if(kind==='status.onAttackChance10000'&&nativeCardStatus(a))recognized.push(Math.min(12,b/100)+'% normal attack chance to inflict '+x.toLowerCase());
  else if(kind==='status.onHitChance10000'&&nativeCardStatus(a))recognized.push(Math.min(12,b/100)+'% chance to inflict '+x.toLowerCase()+' when struck');
  else if((kind==='proc.onAttackChance1000'||kind==='proc.onHitChance1000')&&cardSkillId(a))recognized.push(Math.min(12,c/10)+'% chance to trigger '+skillLabel(a)+(kind==='proc.onAttackChance1000'?' on a landed normal attack against an ordinary monster':' when hit by an ordinary monster')+' (5s cooldown)');
  else if(kind==='items.healPctByItem'&&a===501)recognized.push(signed(b)+'% Red Potion healing');
  else if(kind==='proc.onHitChance1000'&&a==='PR_GLORIA')recognized.push(Math.min(12,c/10)+'% chance on being hit to gain +6% crit chance for 5s');
  else if(kind==='onKill.itemDrop'){
   const reward=a===644?'25 Zeny':a>=12000||a===532?'a Blue Potion':'a Red Potion';
   const label=(c===undefined?b:c)/100+'% chance per roll to find '+reward+' on '+(c===undefined?'ordinary defeats':upper(cleanEnum(b))+' defeats');
   drops.set(label,(drops.get(label)||0)+1);
  }
  else if(kind==='onKill.zeny')recognized.push(b+'% chance to gain 1–'+Math.min(100,a)+' Zeny on ordinary defeats');
  else if(kind==='onKill.spByRace')recognized.push(signed(b)+' SP on '+x+' kill');
  else if(kind==='flags.regenMask')recognized.push(a&1?'No natural HP recovery':'No natural SP recovery');
  else if(kind==='flags.noCastCancel')recognized.push('Ordinary monster hits do not interrupt your casting');
 }
 for(const [label,rolls] of drops)recognized.push(label+(rolls>1?' ('+rolls+' separate rolls)':''));
 const defenses=(row.rules||[]).filter(r=>r.kind==='incoming.monsterDefenseBonusById');
 if(defenses.length){
  const names=[...new Set(defenses.map(r=>inactiveMonsterTargets[r.args[0]]||'its designated target'))];
  recognized.push(signed(defenses[0].args[1])+'% resistance against '+names.join(', ')+' (not currently in Ragna Tactics)');
 }
 return {effect:[...recognized,...rankedSpecialNotes(id,stars,row.appliedNotes||[])].join(' · '),native:row.semantic||row.summary||row.nativeText||'',slot:row.nativeSlot,unsupported:row.unmapped||[]};
}
