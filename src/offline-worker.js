import {setArmoryAdmission} from './armory-save-admission.js';
import {setStagedFieldTracking} from './field-card-earnings.js';
import {setForgeGearAdmission} from './forge-gear-catalog.js';
import {setFieldEnchantAdmission,setPlainEnchantDropsAdmission} from './field-enchant-dust.js';
import {setFootwearRollAdmission} from './footwear-walking.js';
import {setExpandedSkillTrainingAdmission} from './skill-training.js';
import { advance, settleOffline, setJobCatchUpAdmission } from './sim.js';
import { CARDS, OFFLINE_CAP } from './data.js';
import {installSoloMvpCards} from './mvp-reward-catalog.js';
import {bagPickupLimitReason} from './bag-budget.js';
self.onmessage = async ({ data }) => {
  try {
    self.postMessage({started:true});
    // A compatible account may bring previously earned MVP cards into ordinary
    // farming. This only installs their metadata; offline boss gates stay off.
    if(data.soloMvpCatalog===true)installSoloMvpCards(CARDS);
    setForgeGearAdmission(data.forgeGearCatalog===true);
    setArmoryAdmission(data.armoryGearCatalog===true);
    setStagedFieldTracking(()=>data.stagedFieldCards===true);
    setFieldEnchantAdmission(data.fieldEnchantDust===true);
    setPlainEnchantDropsAdmission(data.fieldEnchantDust===true&&data.plainEnchantDrops===true);
    setExpandedSkillTrainingAdmission(data.expandedSkillTraining===true);
    setJobCatchUpAdmission(data.jobCatchUpAdmission===true);
    setFootwearRollAdmission(data.expandedSkillTraining===true);
    if(data.mode==='tower-snapshot'){
      const {decodeSave}=await import('./persistence.js');
      const verified=decodeSave(data.raw,data.now);
      self.postMessage({towerSnapshotResult:data.requestId,verified});
      return;
    }
    const onProgress=progress=>self.postMessage({progress});
    if (data.mode === 'active-tab') {
      // Background tabs throttle animation callbacks. Continue ordinary field
      // farming on return, but suspend all boss encounters while the tab was hidden.
      const elapsed = Number.isFinite(data.elapsed) ? Math.max(0, data.elapsed) : 0;
      const seconds = Math.min(elapsed, OFFLINE_CAP);
      advance(data.state, seconds, { effects: false, activeTabCatchup: true, onProgress });
      self.postMessage({ state: data.state, report: null, activeTab: true, seconds,
        bagPickupLimit:bagPickupLimitReason(data.state), capped: elapsed > OFFLINE_CAP });
    } else {
      const report = settleOffline(data.state, data.elapsed, {onProgress});
      self.postMessage({ state: data.state, report });
    }
  } catch (error) { self.postMessage({error:error.message,...(data.mode==='tower-snapshot'?{towerSnapshotResult:data.requestId}:{})}); }
};
