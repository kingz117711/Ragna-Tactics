// Match the existing command and session gates without turning ordinary
// unspent (or legacy-unspendable) points into a new promotion restriction.
import {JOBS,promotionRequirement} from './data.js';
import {skillRefundProgress} from './skill-refund.js';
import {autoSkillEnabled,autoSkillPlan} from './skill-training.js';
export function promotionUiGate(c,earlyPromotionReady) {
  const gate=promotionRequirement(c.job);
  const meetsLevels=c.jobLevel>=gate.jobLevel&&c.level>=gate.baseLevel;
  if(!meetsLevels)return {eligible:false,meetsLevels,blocker:'levels',label:null,hint:null};
  const blocked=(blocker,label,hint)=>({eligible:false,meetsLevels,blocker,label,hint});
  if(c.hp<=0||c.status==='down')return blocked('down','Recover to advance',null);
  if(c.cast?.kind==='retreat')return blocked('retreat','Finish or cancel retreat',null);
  if(!earlyPromotionReady&&c.job!=='novice'&&c.jobLevel<JOBS[c.job].jobLevelCap)
    return blocked('session','Job cap required','A compatible session is required for early promotion; otherwise reach the job cap first.');
  const refund=skillRefundProgress(c);
  if(refund?.total)return blocked('refund','Finish skill reset',`Finish spending ${refund.total} refunded skill ${refund.total===1?'point':'points'} in Skills before advancing.`);
  if(autoSkillEnabled(c)&&autoSkillPlan(c)?.futureReserved)
    return blocked('reserved','Training points reserved','Auto-training is holding points for later ranks. Keep levelling, or spend them manually before advancing.');
  return {eligible:true,meetsLevels,blocker:null,label:'Ready to Advance',hint:null};
}
