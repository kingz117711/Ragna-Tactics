// Baseline audit: uses the production training rules. No save or catalog mutation.
import assert from 'node:assert/strict';
import {JOBS, SKILLS, classBuilds, jobChoices, promotionRequirement,
  skillCatalog, skillPointsFor} from '../src/data.js';
import {createGame, command} from '../src/sim.js';
import {autoSkillPlan, trainingError, setExpandedSkillTrainingAdmission, promotionTrainingReadiness} from '../src/skill-training.js';

const jobs=['novice'];
for(const job of jobs)for(const [id] of jobChoices(job))if(!jobs.includes(id))jobs.push(id);
const unaudited=Object.keys(JOBS).filter(id=>!jobs.includes(id));
assert.deepEqual(unaudited,[],'Every playable job must appear in the roster audit.');
const root=createGame(42);
const spentAncestors=process.argv.includes('--spent-ancestors');
const earlyAncestors=process.argv.includes('--early-ancestors');
const followPresetHistory=process.argv.includes('--follow-preset-history');
const legacy=process.argv.includes('--legacy-catalog');
const manual=process.argv.includes('--manual-first');
if(legacy)setExpandedSkillTrainingAdmission(false);
const lineage=job=>{
  const stages=[];
  for(let id=job;id;id=JOBS[id].parent)stages.unshift(id);
  if(stages[0]!=='novice')stages.unshift('novice');
  return stages;
};
const stageLevel=(job,atCap)=>atCap||!jobChoices(job).length
  ?JOBS[job].jobLevelCap:promotionRequirement(job).jobLevel;
function fixture(job,preset,atCap){
  const s={...root,characters:structuredClone(root.characters),maps:{},journal:[],
    inventory:structuredClone(root.inventory)};
  const c=s.characters[0],ancestorRemainders=[];c.level=99;
  for(const stage of lineage(job)){
    if(c.job!==stage)assert.equal(command(s,{type:'promote',ids:[c.id],job:stage}),null);
    c.jobLevel=stageLevel(stage,atCap&&(stage===job||!earlyAncestors));
    if(stage===job){c.buildId=preset?.id??c.buildId;return {c,ancestorRemainders};}
    if(followPresetHistory&&preset?.id&&classBuilds(stage).some(b=>b.id===preset.id))c.buildId=preset.id;
    const plan=manual?null:autoSkillPlan(c);
    if(plan?.steps.length)assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
    if(spentAncestors){
      // Push inherited builds toward full spending using actual current-stage
      // ranks first, then any legal ancestor ranks; never credit extra points.
      const ids=skillCatalog(stage).map(([id])=>id).sort((a,b)=>Number(stageOwned(stage,b))-Number(stageOwned(stage,a)));
      while(skillPointsFor(c)>0){
        // The manual stress pass deliberately tries inherited ranks first.
        const next=(manual?[...ids].reverse():ids).find(id=>!trainingError(c,id));
        if(!next)break;
        assert.equal(command(s,{type:'skill-learn',ids:[c.id],skillId:next}),null);
      }
    }
    if(skillPointsFor(c)>0)ancestorRemainders.push({job:stage,points:skillPointsFor(c)});
  }
}
const stageOwned=(job,id)=>SKILLS[id].job===job||Boolean(SKILLS[id].sharedJobs?.includes(job));
function capacity(c,onlyStage){
  const draft={...c,skills:{...c.skills}};
  let ranks=0,next;
  // Unlocks are monotone. Temporarily credit the already-known ranks to remove
  // the point limit only; real job level, prerequisites and rank caps still apply.
  do{
    draft.skillPointCarry=Object.values(draft.skills).reduce((a,b)=>a+b,0);
    next=skillCatalog(draft.job).find(([id])=>(!onlyStage||stageOwned(c.job,id))&&!trainingError(draft,id));
    if(next){const [id]=next;draft.skills[id]=(draft.skills[id]??0)+1;ranks++;}
  }while(next);
  return ranks;
}
const rows=[],missingPresets=[];
for(const job of jobs){
  const presets=job==='novice'?[null]:classBuilds(job);
  if(!presets.length)missingPresets.push(job);
  for(const preset of presets)for(const atCap of [false,true]){
    const {c,ancestorRemainders}=fixture(job,preset,atCap),points=skillPointsFor(c),plan=autoSkillPlan(c),readiness=promotionTrainingReadiness(c);
    rows.push({job,build:preset?.id??'novice-basics',atCap,jobLevel:c.jobLevel,promotable:!!jobChoices(job).length,
      points,ancestorRemainders,readiness,guide:plan?.steps.length??0,guideOlderRanks:plan?.steps.filter(id=>!stageOwned(job,id)).length??0,lineageCapacity:capacity(c,false),stageCapacity:capacity(c,true)});
  }
}
const summarize=group=>({
  cases:group.length,leftover:group.filter(r=>r.guide<r.points).length,
  zeroWithPoints:group.filter(r=>!r.guide&&r.points>0).length,
  lineageShort:group.filter(r=>r.lineageCapacity<r.points).length,
  currentStageShort:group.filter(r=>r.stageCapacity<r.points).length,
  guidesSpendOlderRanks:group.filter(r=>r.guideOlderRanks>0).length
});
const blocked=rows.filter(r=>r.promotable&&r.lineageCapacity<r.points);
// Rank capacity and a usable build are different problems. A job might
// have enough inherited ranks but only one local mechanic, or enough
// choices yet lack a guide that gets a real character through those ranks.
const jobCoverage=jobs.map(job=>{
  const cases=rows.filter(r=>r.job===job);
  const current=skillCatalog(job).filter(([id])=>stageOwned(job,id));
  const counts=predicate=>current.filter(([,def])=>predicate(def)).length;
  const range=key=>{const numbers=cases.map(r=>r[key]);return numbers.length?[Math.min(...numbers),Math.max(...numbers)]:null;};
  const gap=(measure,atCap)=>Math.max(0,...cases.filter(r=>r.atCap===atCap).map(r=>r.points-r[measure]));
  return {job,name:JOBS[job].name,hasPromotion:!!jobChoices(job).length,
    presets:new Set(cases.map(r=>r.build)).size,
    stageSkills:current.length,
    attackSkills:counts(def=>['strike','area','ground','taunt'].includes(def.shape)),
    supportSkills:counts(def=>['buff','heal','revive','summon'].includes(def.shape)),
    passives:counts(def=>def.shape==='passive'),
    otherSkills:counts(def=>!['strike','area','ground','taunt','buff','heal','revive','summon','passive'].includes(def.shape)),
    stageRankCapacityAcrossBothCheckpoints:range('stageCapacity'),
    earliestLineageGap:gap('lineageCapacity',false),capLineageGap:gap('lineageCapacity',true),
    earliestOwnGap:gap('stageCapacity',false),capOwnGap:gap('stageCapacity',true),
    earliestGuideGap:gap('guide',false),capGuideGap:gap('guide',true)};
});
const report={spentAncestors,earlyAncestors,followPresetHistory,legacy,manual,missingPresets,
  promotableReadinessShort:rows.filter(r=>r.promotable&&r.readiness.unspendable>0).length,
  stressCasesWithUnspentAncestors:spentAncestors?rows.filter(r=>r.ancestorRemainders.length).length:null,jobs:jobs.length,earliest:summarize(rows.filter(r=>!r.atCap)),cap:summarize(rows.filter(r=>r.atCap)),
  promotableEarliest:summarize(rows.filter(r=>!r.atCap&&r.promotable)),
  promotableAtCap:summarize(rows.filter(r=>r.atCap&&r.promotable)),
  hardBlockedJobs:[...new Set(blocked.map(r=>r.job))],examples:blocked.slice(0,12),novice:rows.filter(r=>r.job==='novice')};
if(process.argv.includes('--require-own-budget')){
  const shortages=rows.filter(r=>r.stageCapacity<r.points);
  const missingGuide=rows.filter(r=>r.guide<r.points);
  assert.deepEqual(shortages.map(r=>[r.job,r.build,r.jobLevel,r.points-r.stageCapacity]),[],'Every sampled job stage must have enough own-stage ranks.');
  assert.deepEqual(missingGuide.map(r=>[r.job,r.build,r.jobLevel,r.points-r.guide]),[],'Every sampled guide must spend the full budget.');
}
if(process.argv.includes('--roster-markdown')){
  const hard=jobCoverage.filter(r=>r.earliestLineageGap>0||r.capLineageGap>0);
  const guideOnly=jobCoverage.filter(r=>!hard.includes(r)&&(r.earliestGuideGap>0||r.capGuideGap>0));
  const verified=jobCoverage.filter(r=>!hard.includes(r)&&!guideOnly.includes(r));
  const tally=level=>hard.filter(r=>r.hasPromotion===level).length;
  const sorted=[...jobCoverage].sort((a,b)=>Number(b.hasPromotion)-Number(a.hasPromotion)||
    Math.max(b.earliestLineageGap,b.capLineageGap)-Math.max(a.earliestLineageGap,a.capLineageGap)||a.name.localeCompare(b.name));
  console.log([
    '# All-class skill coverage',
    '',
    'Reproduce: `node scripts/audit-promotion-spending.mjs --spent-ancestors --early-ancestors --roster-markdown'+(followPresetHistory?' --follow-preset-history':'')+'`.',
    '',
    `${jobCoverage.length} jobs checked: ${hard.length} have a legal-rank shortage in at least one sampled loadout (${tally(true)} promotion stages and ${tally(false)} terminal jobs). ${guideOnly.length} have sufficient legal capacity in the sample but at least one incomplete guide. ${verified.length} had no budget gap in the sample.`,
    '',
    'Test fixtures use the real training command, earliest promotion and job cap, and an early-ancestor spending stress case. The shortages below are the largest observed for a preset, not guarantees over all manual builds. Terminal jobs are checked at their cap in both passes. A preset count is not evidence that those paths are all viable. Stage skill counts show ownership, not whether two skills feel different in battle. No changes to existing ranks or promotion rules are made by this audit.',
    '',
    ...(spentAncestors?[ `${report.stressCasesWithUnspentAncestors} of ${rows.length} checkpoint/preset fixtures still had unspent points in an ancestor under the stress pass. These later-stage fixtures follow the current permissive promotion rules, not a proposed strict gate.`, '' ]:[]),
    'Work order: fill hard capacity gaps with distinct playable skills before rewriting the guides. Check thin or duplicate kits even when inherited ranks already hide the shortage. Verify two or three genuine builds across each class tree, preserving Novice’s two starter skills as the explicit exception.',
    '',
    `At cap, ${report.cap.currentStageShort}/${report.cap.cases} fixtures lack enough current-stage ranks and ${report.cap.guidesSpendOlderRanks} guides actually spend at least one point on an earlier-stage skill. Earlier-stage prerequisites are counted separately from a true inability to spend all points.`,
    '',
    '| Job | Stage | Presets | Own skills (attack/support/passive/other) | Own ranks missing (early/cap) | Lineage ranks missing (early/cap) | Guide points left (early/cap) |',
    '|---|---|---:|---:|---:|---:|---:|',
    ...sorted.map(r=>`| ${r.name} | ${r.hasPromotion?'Promotion':'Terminal'} | ${r.presets} | ${r.stageSkills} (${r.attackSkills}/${r.supportSkills}/${r.passives}/${r.otherSkills}) | ${r.earliestOwnGap}/${r.capOwnGap} | ${r.earliestLineageGap}/${r.capLineageGap} | ${r.earliestGuideGap}/${r.capGuideGap} |`)
  ].join('\n'));
}else{
  console.log(JSON.stringify(process.argv.includes('--full')?{...report,rows,jobCoverage}:report,null,2));
}
