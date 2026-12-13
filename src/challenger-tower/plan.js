// Proposed content, deliberately independent of sim, account state and field loot.
// The first four kinds are a chapter's screen, flank, specialist and heavy.
const chapters=[
  ['The stolen bell','vesper','garden','thiefBug tarou familiar cramp','mastering','goldenThiefBugBoss',30,55000,1500000],
  ['Drowned crossing','garden','vesper','wreckSkeleton obeaune phen merman','strouf','drake',45,155000,3600000],
  ['The sealed tomb','vesper','orrery','mummy sidewinder isis minorous','anubis','osirisBoss',60,370000,8100000],
  ['Iron march','forge','vesper','orcWarrior zenorc orcArcher tirfing','mobster','orcLordBoss',75,820000,16000000],
  ['Vigil of ashes','orrery','crown','ghoul whisper evilDruid wraith','darkIllusion','darkLord',90,1550000,31000000],
  ['Furnace heart','forge','garden','magmaring fireImp kasa lavaGolem','volcanoSalamander','ifrit',103,3000000,56000000],
  ['The sky vault','garden','forge','petit harpy acidus ferus','hatii','detaleBoss',115,5400000,90000000],
  ['The sleepless stacks','orrery','garden','rybio deviruchi succubus phendark','timeHolder','gloomUnderNight',126,8800000,145000000],
  ['The broken company','forge','orrery','seyren eremes cecil howard','doppelganger','eremesMvp',136,14000000,245000000],
  ['Last light','crown','vesper','dolorThanatos maeroThanatos desperoThanatos odiumThanatos','naghtSieger','thanatos',145,23500000,375000000]
].map(([title,home,away,pack,mini,mvp,level,hp,finish])=>
  ({title,home,away,pack:pack.split(' '),mini,mvp,level,hp,finish}));

// North / west / east, one letter per socket. New wave after a complete sweep.
// The budget is shared across the entire encounter, never applied to each body.
const patterns=[
  ['First watch','AAA / A / A',1,1],
  ['Split patrol','AA / BB / BB',1.08,1.02],
  ['Rear guard','CCA / AA / AA',1.16,1.04],
  ['Relief column','AA / B / B ; CC / A / A',1.27,1.06],
  ['Warden','- / A / A',3.5,1.09],
  ['Heavy escort','DDA / B / B',1.42,1.10],
  ['Pincer','CC / BBA / BBA',1.54,1.12],
  ['Second watch','DA / A / A ; CC / BB / BB',1.66,1.14],
  ['Last defence','CC / AB / AB ; DD / CA / CA',1.82,1.17],
  ['Keeper','- / B / B',null,1.22]
];
const reserves=['baphomet','pharaohBoss','eddgaBoss','phreeoni'];
const rooms=['vesper','garden','forge','orrery','crown'];
const mvpRotation=[...chapters.map(ch=>ch.mvp),...reserves];
const modulo=(n,d)=>((n%d)+d)%d;
// Week zero starts Monday 00:00 Malaysia time on 5 January 1970. The
// authoritative server supplies and pins this number to each attempt.
export function towerWeek(timestampMs){
  if(!Number.isSafeInteger(timestampMs))throw RangeError('Invalid timestamp');
  return Math.floor((timestampMs+8*3600000+3*86400000)/(7*86400000));
}

function index(floor){
  if(!Number.isSafeInteger(floor)||floor<1)throw RangeError('Positive integer floor required');
  return (floor-1)%100;
}
export function resumeFloor(cleared,mode='regular'){
  if(!Number.isSafeInteger(cleared)||cleared<0||cleared>=Number.MAX_SAFE_INTEGER||
    !['regular','endless'].includes(mode)||(mode==='regular'&&cleared>100))throw RangeError('Invalid progress');
  if(mode==='regular'&&cleared===100)return null;
  return 1+5*Math.floor(cleared/5);
}
export function planFloor(floor,mode='regular',week=0){
  const i=index(floor),chapter=Math.floor(i/10),slot=i%10;
  if(!Number.isSafeInteger(week))throw RangeError('Invalid tower week');
  if(!['regular','endless'].includes(mode)||(mode==='regular'&&floor>100))throw RangeError('Invalid climb');
  const lap=Math.floor((floor-1)/100),endless=mode==='endless';
  const ch=chapters[chapter], [formation,script,budget,pressure]=patterns[slot];
  const rank=slot===9?'mvp':slot===4?'mini':'normal';
  const species=chapters[modulo(chapter+modulo(week,chapters.length),chapters.length)];
  const baseMvp=endless&&chapter%3===0?reserves[(chapter/3+lap)%4]:ch.mvp;
  const boss=rank==='mvp'?mvpRotation[modulo(mvpRotation.indexOf(baseMvp)+modulo(week,mvpRotation.length),mvpRotation.length)]
    :rank==='mini'?species.mini:null;
  const room=[2,3,4,7].includes(slot)?ch.away:ch.home;
  const hall=rooms[(rooms.indexOf(room)+lap%5)%5];
  const waves=script.split(' ; ').map(row=>{
    const units=[];
    row.split(' / ').forEach((group,g)=>{
      if(group==='-')return;
      [...group].forEach((letter,socket)=>{
        units.push({kind:species.pack['ABCD'.indexOf(letter)],group:['north','west','east'][g],socket});
      });
    });
    return units;
  });
  if(boss)waves[0].unshift({kind:boss,group:'boss',socket:0});
  // Each new century starts above the preceding century's ordinary floors.
  // Add lap increments rather than multiplying by the opening tier again.
  const ceiling=chapters[chapter+1]?.hp??46e6;
  const scale=rank==='normal'?Math.min(1,(ceiling/ch.hp-1)/.9):1;
  const hp=Math.round((budget===null?ch.finish:ch.hp*(1+(budget-1)*scale))+lap*(rank==='mvp'?385e6:rank==='mini'?90e6:46e6));
  const attack=Math.round(100*pressure+24*chapter+lap*245);
  const level=Math.min(150,ch.level+Math.floor(slot*((chapters[chapter+1]?.level??151)-ch.level)/10)+120*lap);
  const band=1+Math.floor(chapter/2);
  const reward=endless?{dust:rank==='mvp'?5:rank==='mini'?2:1,ore:rank==='mvp'?1:0,zeny:0}
    :{dust:band*(rank==='mvp'?6:rank==='mini'?3:1),ore:rank==='mvp'?2*band:rank==='mini'?band:0,
      zeny:band*(rank==='mvp'?30000:rank==='mini'?15000:3000)};
  // Review metadata only; a future server must validate the clear and roll
  // the real species-specific repeatable loot table once per eligible week.
  const mvpDropPolicy=mode==='regular'&&rank==='mvp'?'normal-table':'none';
  return {floor,mode,week,chapter:chapter+1,title:ch.title,hall,rank,boss,formation,waves,level,hp,attack,reward,mvpDropPolicy};
}
