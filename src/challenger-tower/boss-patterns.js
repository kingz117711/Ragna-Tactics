// Prototype Tower telegraphs. Shape tests and warning timing are shared by the
// isolated combat simulator and its renderer. Damage and timing are provisional.
const PATTERNS = {
  goldenThiefBugBoss:'burst', drake:'lane', osirisBoss:'ring', orcLordBoss:'lane',
  darkLord:'burst', ifrit:'stack', detaleBoss:'cone', gloomUnderNight:'ring',
  eremesMvp:'pursuit', baphomet:'ring', pharaohBoss:'lane', eddgaBoss:'burst', phreeoni:'cone'
};
const names={burst:'Burst',lane:'Marked lane',ring:'Danger ring',stack:'Stack together',cone:'Frontal cone',pursuit:'Marked pursuit'};
const length=(x,y)=>Math.hypot(x,y);
const markedPattern=type=>type==='stack'||type==='pursuit';

function direction(from,to) {
  const dx=to.x-from.x,dy=to.y-from.y,d=length(dx,dy);
  return d>1e-6 ? {x:dx/d,y:dy/d} : {x:0,y:1};
}

function nextPattern(boss, state) {
  if(boss.kind!=='thanatos')return PATTERNS[boss.kind] || 'burst';
  const fraction=boss.hp/boss.towerMaxHp;
  if(fraction>.7)return 'lane';
  if(fraction>.35)return state.lastType==='lane'?'ring':'lane';
  if(state.lastType==='ring')return 'stack';
  return state.lastType==='lane'?'ring':'lane';
}

export function createBossWarning(boss, targets, state) {
  if(!boss || boss.hp<=0 || !Array.isArray(targets) || !targets.length)return null;
  const target=targets[state.sequence%targets.length];
  const type=nextPattern(boss,state),origin={x:boss.x,y:boss.y};
  const center=(type==='burst'||type==='stack'||type==='pursuit') ? {x:target.x,y:target.y} : origin;
  return {type,label:names[type],center,origin,targetId:target.id,direction:direction(origin,target),
    remaining:3,total:3, radius:type==='ring'?10:type==='stack'?4:type==='pursuit'?4:5,
    innerRadius:type==='ring'?4:0,range:22,halfWidth:3,halfAngle:Math.PI/6};
}

// Ground attacks stay at their initial position. A stack or pursuit is
// attached to its mark; its displayed center and actual impact move together.
export function inBossWarning(warning, point) {
  const dx=point.x-warning.center.x,dy=point.y-warning.center.y,d=length(dx,dy);
  if(warning.type==='lane'||warning.type==='cone') {
    const forward=dx*warning.direction.x+dy*warning.direction.y;
    const side=Math.abs(dx*warning.direction.y-dy*warning.direction.x);
    if(forward<0 || forward>warning.range)return false;
    return warning.type==='lane' ? side<=warning.halfWidth : side<=forward*Math.tan(warning.halfAngle);
  }
  return d<=warning.radius && d>=warning.innerRadius;
}

export function newBossPatternState() { return {timer:6,sequence:0,warning:null}; }

// One transition per tick; callers advance on the game's fixed STEP. Warning
// time never advances in a wave gap or when the boss is dead.
export function stepBossPattern(state,boss,targets,dt) {
  if(!Number.isFinite(dt)||dt<0)throw RangeError('Invalid warning time');
  const {resolved: _previousResolution, ...current}=state;
  state=current;
  if(!boss||boss.hp<=0||!targets.length)return {...state,warning:null};
  if(!state.warning) {
    const timer=Math.max(0,state.timer-dt);
    if(timer>1e-9)return {...state,timer};
    return {...state,timer:0,warning:createBossWarning(boss,targets,state)};
  }
  const followsMark=markedPattern(state.warning.type);
  const marked=followsMark ? targets.find(c=>c.id===state.warning.targetId) : null;
  if(followsMark&&!marked)return {timer:2,sequence:state.sequence+1,lastType:state.warning.type,warning:null};
  const warning=marked ? {...state.warning,center:{x:marked.x,y:marked.y}} : state.warning;
  const remaining=warning.remaining-dt;
  if(remaining>1e-9)return {...state,warning:{...warning,remaining}};
  const victims=targets.filter(c=>inBossWarning(warning,c)).map(c=>c.id);
  // Two full seconds to regroup before the next cast, including before stacks.
  return {timer:2,sequence:state.sequence+1,lastType:warning.type,warning:null,resolved:{type:warning.type,victims}};
}

// Polygon vertices are world coordinates; project every vertex through the
// same camera as actors. Rings include an inner polygon for even-odd filling.
export function bossWarningPaths(warning) {
  const circle=(r)=>Array.from({length:48},(_,i)=>{
    const a=i*Math.PI*2/48;return {x:warning.center.x+Math.cos(a)*r,y:warning.center.y+Math.sin(a)*r};
  });
  if(warning.type==='lane') {
    const {x,y}=warning.origin, d=warning.direction, w=warning.halfWidth,r=warning.range;
    return [[{x:x-d.y*w,y:y+d.x*w},{x:x+d.y*w,y:y-d.x*w},
      {x:x+d.x*r+d.y*w,y:y+d.y*r-d.x*w},{x:x+d.x*r-d.y*w,y:y+d.y*r+d.x*w}]];
  }
  if(warning.type==='cone') {
    const angle=Math.atan2(warning.direction.y,warning.direction.x), origin=warning.origin;
    return [[origin,...Array.from({length:25},(_,i)=>{
      const a=angle-warning.halfAngle+i*warning.halfAngle*2/24;
      return {x:origin.x+Math.cos(a)*warning.range,y:origin.y+Math.sin(a)*warning.range};
    })]];
  }
  return warning.innerRadius?[circle(warning.radius),circle(warning.innerRadius)]:[circle(warning.radius)];
}
