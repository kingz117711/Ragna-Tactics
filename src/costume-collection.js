// Completed wardrobe collection: only verified, wearable game layers.
export const COSTUME_COLLECTION=Object.freeze([{"id":19284,"name":"[Event] New Wave Sunglasses","slots":["Face"],"equippedKey":"newWaveSunglasses"},{"id":31205,"name":"Big Orc Hero's Helmet","slots":["Head"],"equippedKey":"bigOrcHeroHelmet"},{"id":400749,"name":"Afterlife Guide Cap","slots":["Head"],"equippedKey":"afterlifeGuideCap"},{"id":19716,"name":"Alice Doll","slots":["Head"],"equippedKey":"aliceDoll"},{"id":19934,"name":"Alive Ten Gallon Hat Of Flame","slots":["Head"],"equippedKey":"tenGallonFlameHat"},{"id":20315,"name":"Analyze Eye","slots":["Mouth"],"equippedKey":"analyzeEye"},{"id":19765,"name":"Angel Wing Ears","slots":["Face"],"equippedKey":"angelWingEars"},{"id":20541,"name":"Angel's Ribboned Wings","slots":["Back"],"equippedKey":"ribbonWings"},{"id":31118,"name":"Assassin Skull Mask","slots":["Face"],"equippedKey":"assassinSkullMask"},{"id":31885,"name":"Aura of Antigravity","slots":["Mouth"],"equippedKey":"auraOfAntigravity"},{"id":20448,"name":"Aura of Downpour","slots":["Mouth"],"equippedKey":"auraOfDownpour"},{"id":31803,"name":"Aura of Tornado","slots":["Mouth"],"equippedKey":"auraOfTornado"},{"id":31395,"name":"Aura of Wisdom","slots":["Mouth"],"equippedKey":"auraOfWisdom"},{"id":410289,"name":"Baby Gloom Underneath","slots":["Face"],"equippedKey":"babyGloomUnderneath"},{"id":31121,"name":"Bat Stole","slots":["Mouth"],"equippedKey":"batStole"},{"id":20247,"name":"Black Hand of Destiny","slots":["Head"],"equippedKey":"blackHandOfDestiny"},{"id":20068,"name":"Black Rabbit Headband","slots":["Head"],"equippedKey":"blackRabbitHeadband"},{"id":400149,"name":"Black Thunder","slots":["Face"],"equippedKey":"blackThunder"},{"id":480393,"name":"Blue Moon Crescent","slots":["Back"],"equippedKey":"blueMoonLoliRuri"},{"id":410201,"name":"Book of Skulls","slots":["Back"],"equippedKey":"bookOfSkulls"},{"id":20318,"name":"Charleston Antenna","slots":["Face"],"equippedKey":"charlestonAntenna"},{"id":20399,"name":"Crow Tengu Mask","slots":["Face"],"equippedKey":"crowTenguMask"},{"id":20132,"name":"Dark Aura","slots":["Mouth"],"equippedKey":"darkAura"},{"id":400744,"name":"Drooping Po","slots":["Head"],"equippedKey":"droopingPo"},{"id":400747,"name":"Drooping Shifu","slots":["Head"],"equippedKey":"droopingShifu"},{"id":400746,"name":"Drooping Tigress","slots":["Head"],"equippedKey":"droopingTigress"},{"id":400914,"name":"Drooping Toothless","slots":["Head"],"equippedKey":"droopingToothless"},{"id":20405,"name":"Eremes' Scarf","slots":["Mouth"],"equippedKey":"eremesScarf"},{"id":31057,"name":"Eremes' Scarf (Black)","slots":["Mouth"],"equippedKey":"blackEremesScarf"},{"id":19621,"name":"Evil Wing Ears","slots":["Face"],"equippedKey":"evilWingEars"},{"id":31978,"name":"Fire Red Giant","slots":["Head"],"equippedKey":"fireRedGiant"},{"id":480361,"name":"Four Soul’s Dual Swords","slots":["Back"],"equippedKey":"fourSoulDualSwords"},{"id":20443,"name":"Guardian of Sun Helma","slots":["Head"],"equippedKey":"guardianOfSunHelma"},{"id":440018,"name":"Helm of Galaxia","slots":["Head"],"equippedKey":"helmOfGalaxia"},{"id":420152,"name":"Light and Dark Master","slots":["Mouth"],"equippedKey":"lightAndDarkMaster"},{"id":19549,"name":"Magestic Goat","slots":["Head"],"equippedKey":"majesticGoat"},{"id":20430,"name":"Servants of Morocc","slots":["Face"],"equippedKey":"servantsOfMorocc"},{"id":420010,"name":"Shadowbender","slots":["Mouth"],"equippedKey":"shadowbender"},{"id":480433,"name":"Twin Edge","slots":["Back"],"equippedKey":"twinEdge"},{"id":19598,"name":"Wondering Wolf Helm","slots":["Head","Face"],"equippedKey":"wanderingWolfHelm"},{"id":401513,"name":"Shaman’s Hat","slots":["Head"],"equippedKey":"shamansHat"},{"id":410491,"name":"Violet Starlight","slots":["Face"],"equippedKey":"violetStarlight"},{"id":480611,"name":"Spear of Himmelmez","slots":["Back"],"equippedKey":"himmelmezSpear"},{"id":480469,"name":"Con of Singapura","slots":["Mouth"],"equippedKey":"conOfSingapura"},{"id":480581,"name":"Samurai Twin Sword","slots":["Back"],"equippedKey":"samuraiTwinSword"},{"id":480059,"name":"Archangel Moving Wings","slots":["Back"],"equippedKey":"archangelMovingWings"},{"id":480437,"name":"Himmelmez Sword","slots":["Back"],"equippedKey":"himmelmezSword"},{"id":480408,"name":"Dragon Wing","slots":["Back"],"equippedKey":"dragonWing"},{"id":20509,"name":"Wings of Uriel","slots":["Back"],"equippedKey":"wingsOfUriel"}].map(row=>Object.freeze({...row,slots:Object.freeze([row.slots[0]])})));
export const costumeById=id=>COSTUME_COLLECTION.find(row=>row.id===Number(id))??null;
export function costumeReference(c,job,sex){
  if(!COSTUME_COLLECTION.includes(c))return '';
  const q=new URLSearchParams({job:String(Number.isSafeInteger(job)&&job>=0?job:0),sex:sex==='f'?'0':'1',headStyle:'2'});
  const [primary]=c.slots;
  if(c.id===400149)return 'https://www.divine-pride.net/database/item/'+c.id;
  q.set(({Head:'top',Face:'middle',Mouth:'bottom',Back:'garment'})[primary],String(c.id));
  return 'https://www.divine-pride.net/tools/dressup?'+q;
}
export const costumeSlotText=c=>c.slots.join(' + ');

// These independent effects were imported with eight- or sixteen-frame facing
// cycles. The idle vendor previews concatenate three cycles, including angle
// changes, but the first always matches the requested idle route's facing.
const FACING_CYCLE_FIRST = new Set([
 'auraOfTornado','darkAura','auraOfDownpour','shadowbender','lightAndDarkMaster',
 'conOfSingapura','auraOfAntigravity','violetStarlight','charlestonAntenna',
 'fireRedGiant','blackRabbitHeadband','crowTenguMask','servantsOfMorocc',
 'blackHandOfDestiny','auraOfWisdom','bookOfSkulls','analyzeEye',
 'babyGloomUnderneath','archangelMovingWings',
]);
export function wardrobeFacingCycle(name, frameCount, facing) {
 if(name==='servantsOfMorocc'&&facing!==0)return 1;
 if(FACING_CYCLE_FIRST.has(name)&&(frameCount===24||frameCount===48))return frameCount/3;
 return frameCount;
}

// Ordinary accessories keep the exact host frame; independent FX retain the donor clock.
export function accessoryPose(metadata,action,hostFrame,elapsedMs,visual){
 if (metadata?.clock === 'independent' && action?.framesByHost?.length) {
   const trackId = action.framesByHost[Math.min(Math.max(0,hostFrame),action.framesByHost.length-1)];
   const track = Number.isInteger(trackId) ? metadata.phaseTracks?.[trackId] : null;
   if (!track) return null; // the original may have an entirely blank action
   const [delay,frames]=track;
   if (!frames.length || !Number.isFinite(delay) || delay <= 0) return null;
   const steps=visual?wardrobeFacingCycle(visual.name,frames.length,visual.direction):frames.length;
   const phase=Math.floor(Math.max(0,Number(elapsedMs)||0)/delay)%steps;
   return frames[phase] ?? null; // never fill a naturally transparent phase
 }
 if (!action?.frames?.length) return null;
 const independent=metadata?.clock==='independent'&&Number.isFinite(action.delay)&&action.delay>0;
 const phase=independent ? Math.floor(Math.max(0,Number(elapsedMs)||0)/action.delay)%action.frames.length
   : Math.min(Math.max(0,hostFrame),action.frames.length-1);
 return action.frames[phase];
}
