import {isTowerPilotPagesHost} from './account-config.js';
import {towerPilotClient} from './tower-pilot-client.js';
import {towerPilotFlow} from './tower-pilot-flow.js';
import {createTowerSaveChecker} from './tower-save-checker.js';
import {towerPilotView,towerPilotPresentation,towerVisualFrameTime} from './tower-pilot-view.js';
import {towerStairWalk} from './challenger-tower/stair-walk.js';
import {towerEncounter} from './challenger-tower/encounter.js';
import {warmTowerArrowStorm} from './challenger-tower/tower-fx.js';
import {beginLiveTower,endLiveTower,advanceLiveTowerFloor,towerSaveProjection} from './challenger-tower/live-session.js';
import {readyTowerFight,stepTowerFight} from './challenger-tower/fight.js';
import {towerWeek,resumeFloor} from './challenger-tower/plan.js';
import {starterDismissBlock} from './tavern-adventure-ids.js';
import {variableCastReadout as roCastReadout} from './cast-threshold.js';
import {TRAIT_LABELS,traitText,statSuffix} from './gear-traits.js';
import {primeManualFieldArt,manualFieldCursorReady} from './manual-field-review.js';
import {manualGroundReviewTarget, manualGroundReviewStyle} from './sim.js';
import {catchUpControls} from './job-catch-up-ui.js';
import {hasJobCatchUp} from './job-catch-up-protocol.js';
import {hasTavernState} from './tavern-save-protocol.js';
import { selectedMonsterDetails, displayedMonsterSelection } from './selected-monster-hud.js';
import {armoryAdmitted,isArmoryId,setArmoryAdmission} from './armory-save-admission.js';
import {bindCurrentMapIntel,currentMapIntelMarkup,monsterDropMarkup} from './current-map-intel.js';
import {mountActiveBuffHud} from './active-buff-hud.js';
import {pendingStagedFieldKills,setStagedFieldTracking} from './field-card-earnings.js';
import {resolveFieldCardRecovery,validFieldNonce} from './field-card-recovery.js';
import {gearStatDeltaMarkup} from './gear-stat-deltas.js';
import {hasSkillRefund,skillRefundQuote,skillRefundProgress,catchUpFullyCompleted} from './skill-refund.js';
import {workstation,enchantWorkbench,insigniaLibrary,insigniaDetail} from './workshop-view.js';
import {HUD_DESTINATIONS,hudGroup,hudButtons,fieldHudPage,lowFieldSp} from './field-hud.js';
import {FORGE_SOCKET_ITEM,setForgeGearAdmission} from './forge-gear-catalog.js';
import {canClaimFieldEnchantDust,fieldEnchantLedger,pendingFieldEnchantKills,setFieldEnchantAdmission,setPlainEnchantDropsAdmission} from './field-enchant-dust.js';
import {appliedEnchantStats} from './gear-enchant-save.js';
import {resolveForgeMutationIntent,validForgeMutationReadback,readForgeCheckpoint} from './forge-enchant-client.js';
import {ENCHANT_MATERIAL,normalEnchantOptions} from './gear-enchant-rules.js';
import {forgeEnchantPreview} from './forge-enchant-preview.js';
import {setFootwearRollAdmission} from './footwear-walking.js';
import {SKILL_RANK_SAVE_PROTOCOL,needsExpandedSkillReader} from './skill-rank-save-protocol.js';
import {POTION_CARRY_PROTOCOL} from './potion-carry-protocol.js';
import {installSoloMvpCards} from './mvp-reward-catalog.js';
import {futureMvpCardFitsSlot} from './mvp-card-effects.js';
import {soloMvpIntent,soloMvpOrder,soloMvpView} from './solo-mvp-controls.js';
import {SEAL_HOLD_SECONDS,thanatosEntryError} from './thanatos-soul-seals.js';
import {createSoloMvpSession} from './solo-mvp-session.js';
import {ownerMonitorMarkup,mountOwnerMonitor} from './owner-monitor-ui.js';
import { mvpTierProfile } from './field-mvp-tier-tuning.js';
import {firstRunGuide, nextFirstRunGuideStep, shouldShowFirstRunGuide} from './first-run-guide.js';
import {playerHelpMarkup} from './player-help.js';
import {katarHandlingPercent} from './katar-handling.js';
import {refineFailureHint} from './refine-economy-proposal.js';
import { baseStatCapForLevel, attributeCapForLevel } from './advanced-stat-caps.js';
import {canEditFieldLoadout,fieldLoadoutError} from './field-loadout.js';
import {CARRY_LIMIT,TRAVEL_PACK_PROTOCOL,supplyCarryLimit,SUPPLY_CATALOG,POTION_IDS,SUPPLY_IDS,carriedCount,carriedSupply,potionCarryRoom,supplyStock,supplyBuff} from './travel-supplies.js';
import {ordersSupplyMarkup,ordersUtilityToolsMarkup,restockMarkup,restockSummaryMarkup} from './orders-supply-ui.js';
import {restockBatchQuote,restockQuote,restockNeedsCombinedReader} from './restock.js';
let pendingRestock=null;
import {setExpandedSkillTrainingAdmission,autoSkillPlan,autoSkillEnabled,buildTrainingTargets,promotionTrainingReadiness} from './skill-training.js';
import {bagPickupLimitReason,ownedEquipmentCount,EQUIPMENT_COUNT_LIMIT,BAG_CAPACITY_MESSAGE} from './bag-budget.js';
import {rankedCardDescription} from './card-description.js';
import {CARD_SAVE_PROTOCOL,hasProtectedCardProgress,isCardSaveMutation} from './card-save-protocol.js';
import {cardCloudOptions,effectiveCardSaveKeys,protectedCardSaveKeys,writerSaveKey,isProtectedCardSave,seedCardSaveWithOverflow,cardSyncMessage,supportsCardSave,cardMutationDigest,cardMutationMetaKey,resolveCardMutationIntent} from './card-save-namespace.js';
import { statAllocationReview } from './stat-allocation-review.js';
import {AUTO_MATERIAL_IDS,AUTO_MATERIAL_DEFAULT_KEEP,AUTO_MATERIAL_MAX_KEEP,autoMaterialUnitPrice} from './material-auto-sell.js';
import {AUTO_SALE_IDS, isAutoSaleItem, bulkGearProtection, equippedGearIds, gearSaleLocked, quoteBulkGearSale, bossSetProtectionNote} from './trade-in.js';
import {ORE_EXCHANGE_PAIRS, ORE_EXCHANGE_COST, findOreExchanger, oreExchangeBlock, oreExchangeMax} from './ore-exchange.js';
import {cardForMonster,fieldCardDropOdds} from './field-card-expansion.js';
import {cardAlbumMarkup} from './card-album-ui.js';
import {cardStarLabel, cardUpgradeQuote, looseCardStacks} from './card-stars.js';
import {learnedBuildPreset} from './build-guides.js';
import {characterGearSlots,hasDaggerOffhandSlot,OFFHAND_DAGGER_SLOT,OFFHAND_DAGGER_LABEL,isDaggerGear,gearItemFor,gearUsesBothHands,shieldEquipBlock,gearJobRestriction} from './data.js';
import {wardrobeMarkup,mountWardrobe} from './wardrobe-ui.js';
import {mountMapMusic} from './map-music-panel.js';
import {TITLE_MUSIC_SCENE} from './map-music.js';
import {combatAudio} from './ro-combat-audio.js';
import { createAccountSocial } from './account-social.js';
import { createWorldFeed, WORLD_SCROLLBACK } from './world-chat.js';
import {createCloudSaveGuard,farmProgressKey,savedProgressKey} from './cloud-save-progress.js';
import {createManualHotbar} from './manual-hotbar-ui.js';
import { collectGearWorkbench, gearCopyCount, gearWorkbenchEnchant, GEAR_GROUPS_PER_PAGE, GEAR_ROLLS_PER_PAGE, invalidateGearWorkbench, newGearFilters } from './gear-workbench.js';
import { equipmentPage, groupEquipmentCopies } from './equipment-display.js';
import {exitSaveMessage,mountReleasePrompt,waitForExitStep} from './release-watch.js';
import {createOverflowSaveStore} from './browser-overflow-save.js';
import { PLACED_MONSTERS, PLACED_CARDS, FIELD_SKILLS, fieldSkillAvailable, SKILLS, learnedRank, learnedSkillPower, activeSkillId, skillPointsFor, activeSlots, ACTIVE_SLOTS, BUFF_SLOTS, autoBuffSlots, isActiveSkill, isBuffSkill, prereqMet, missingPrereqs, skillFamily, STATUS, jobLineage, combatJob, REFINEMENT, ORE_INFO, gearVariant, AFFINITIES, ELEMENTS, spellElement, BOUNTIES, ATTRIBUTES, MAX_BASE_LEVEL, CARDS, supplyIconPath, FORGE, promotionLevel, promotionRequirement, classBuilds, selectedBuild, jobChoices, HUNT_RADII, DEFAULT_HUNT_RADIUS, MAX_AUTO_BATTLE_RADIUS, MAPS, mapBounds, JOBS, MONSTERS, monsterLevel, monsterMaxHp, monsterAtk, EQUIPMENT, GEAR_ITEMS, GEAR_SLOTS, GEAR_SHOP, gearIconPath, gearFitsSlot, ALL_GEAR_SETS, gearSetPieceId, gearSetsFor, ITEMS, refineCost, refineSuccessPercent, refineSafeLimit, TACTICS, TARGET_PREFS, JOB_ROLES, ROLE_LABELS, STEP, OFFLINE_CAP, OFFLINE_CAP_LABEL, baseNeed, jobNeed } from './data.js';
import { setJobCatchUpAdmission, activeFieldBuffs, statAllocationFocus, statResetQuote, completedRetreat, restockHuntDestination, thanatosSoulSealStatus, fieldReviveStatus, refreshBagCapacity, autoGearPlan, availablePoints, statRaiseCost, statRangeCost, forgePrice, shopPrice, command, tick, stats, advanceCooperatively, settleOfflineCooperatively, autoBattleArea, canResumeAutoBattleHold, rosterLimit, engaged, effectiveTactics, isLeader, canEquipGear, activeGearSets, partyOf, PARTY_SIZE, MAX_PARTIES, MINIBOSS_TOKEN_PRICE, MINIBOSS_EXCHANGE_ITEMS, canHeal, canHealAllies, achievementState, sellPrice, ensureRecords, MAX_CONTRACTS, GUILD_QUESTS, guildState, activeCardCombos } from './sim.js';
import {codexIndexMarkup, mountCodexIndex, stackingCapsMarkup, bossCardDamageMarkup} from './codex-index.js';
import { refinementResult, playForgeCue, primeForgeAudio, stopForgeCue } from './refinement-ui.js';
import { skillRow, skillJobFilters, skillSummary, skillTree, buildCards, buildsFor, rotationStrip, comboPlanner, skillIcon, setSkillIconRoutes } from './skills-ui.js';
import {trainingSelectionForCard} from './skill-build-cards.js';
import { petName, petSanctuaryMarkup } from './pets-ui.js';
import { FIELD_MVP_ENCOUNTERS, FIELD_MVP_IDS, FIELD_MVP_BY_MAP, fieldMvpForMap, fieldMvpCastName, fieldMvpTelegraphHint, fieldMvpTelegraphShape } from './field-mvp.js';
import { tokenExchangeBoard, MVP_TOKEN_BATCH } from './miniboss-tokens.js';
import { fieldMvpRewardCooldownRemaining } from './field-mvp-rewards.js';

import { createTabAwayClock } from './tab-away-clock.js';
import { protectedBackup, SAVE_KEY, BACKUP_KEY, AUTOSAVE_INTERVAL_MS, saveKeysFor, loadGame, saveGame, encodeSave, decodeSave, MAX_SAVE_CHARACTERS, isSaveStorageQuotaError } from './persistence.js';
import { Sprites } from './sprites.js';
import { Renderer } from './renderer.js';
import {onFloor,projectedFloorAt} from './dungeon-navigation.js';
import { acknowledgePoint } from './feedback.js';
import { ATLAS_LEVELS, ATLAS_REGIONS, ATLAS_SIZE, filterAtlas } from './atlas.js';
import { atlasRouteGuide, atlasRouteSearchText, atlasMonsterRoute } from './atlas-route-guides.js';
import { gmPanel } from './gm.js';
import {GM_GRANT_TYPES,gmGrantSearch,gmGrantQuote,stageGmGrant} from './gm-targeted-grants.js';
import { getBrowserSession, setBrowserSession, clearBrowserSession, testSession, getApiBase, shouldSkipLogin, cloudGetSave, hasCloudArmoryCheckpoint, cloudListSaves, cloudMe, cloudPutSave, cloudLogout, cloudWorldFeed, cloudWorldPost, cloudWorldRemove, cloudGuild, cloudGuildAction, cloudGuildChat, cloudGuildPost, cloudFriends, cloudFriendsBroadcastFeed, cloudFriendsBroadcastPost, cloudFriendAction, cloudWhispers, cloudWhisperPost, cloudSoloMvpAction, cloudGearEnchant } from './auth.js';
import { renderLoginScreen, renderLoginLoading, poringRouteMarkup, setLoadingProgress } from './login.js';
import { pickPlayerSave, acceptCloudCheckpoint, checkpointDiverged, rememberCloudCheckpoint,
  checkpointLineageKey, cloudLoadWithoutBrowserWrite, planCloudSaveRetry, holdUnconfirmedExit, clearUnconfirmedExit, unconfirmedExitHeld, retainUnconfirmedLocal, reconcileUnconfirmedExit } from './player-save.js';
import { accountCacheRealm } from './account-config.js';
import { mountGmConsole, gmActionFor } from './gm-console.js';
import { applyTheme, normalizeTheme, animatePanelOpen, animatePanelClose, animateDialogOpen, animateDialogClose, animateHubSection, animateTabChange, prefersReducedMotion } from './ui-motion.js';

const $ = id => document.getElementById(id);
const mapMusicRoot = $('map-music'), mapMusicHome = mapMusicRoot?.parentElement;
const mapMusic = mapMusicRoot ? mountMapMusic(mapMusicRoot,{maps:MAPS,storage:localStorage}) : null;
function moveMusicToLogin(onLogin) {
  if(!mapMusicRoot)return;
  const host=$('login-music-host');
  const parent=onLogin?host:mapMusicHome;
  if(!parent)return;
  if(mapMusicRoot.parentElement!==parent) {
    mapMusic?.closePanel();
    parent.append(mapMusicRoot);
  }

}
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const number = value => Math.floor(value).toLocaleString();
const formatHp = value => Math.ceil(value).toLocaleString();
const duration = seconds => seconds >= 3600 ? `${(seconds / 3600).toFixed(1)}h` : `${Math.floor(seconds / 60)}m ${Math.floor(seconds % 60)}s`;
let towerLive=null,towerPilotLive=null,towerPilotLobby=null,pilotEntryPending=false;
let towerOwnsFullscreen=false;
let state, renderer, sprites, ready = false, writable = false, settling = false, selected = new Set(['c1', 'c2']);
let mapTransition = null;
let fieldAwardFreeze=null;
let releaseSaving = false, stopReleasePrompt = () => {}, leaveSaving = false, exitSyncAttempt = null;
let cloudResolution=null;
const supportsSaveCheckpoint=profile=>profile?.saveCheckpointProtocol===1||profile?.saveConflictGuard===true;
const cloudReviewFetch=(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(12000)});
const LEAVE_NOTICE_KEY = 'ragna-tactics:leave-notice';
let cloudOnlyAckRevision = -1, localSaveFailure = 'local-failed';
let hovered = null, orderMode = null, coachDismissed = false, saveError = false;
const tabAway = createTabAwayClock(OFFLINE_CAP * 1000);
let selectedMonster = null;
let resumeJob = false, resumeRetry = false, resumeScenePending = false;
const hiddenNotices = new Set();
// One player save per sign-in. Existing slots remain on disk and in cloud storage.
let ownerMonitorSession = null, disposeOwnerMonitor = null;
function clearOwnerMonitor() { disposeOwnerMonitor?.(); disposeOwnerMonitor = null; }
let currentSession = null, currentKeys = saveKeysFor('guest', 1);
const overflowSaves=createOverflowSaveStore(localStorage);
const savedDevice=overflowSaves.view;
let overflowRevision=-1, overflowWriting=null;
let cloudSyncing = null, cloudWriteAllowed = false;
let negotiatedSaveCodec = null, cloudConflictGuard = false, cloudToken = null, cloudConflict = false;
let checkpointRevision = 0, cloudCheckpointRevision = -1, checkpointProgress = 0;
let measuredFarmProgress = null;
const cloudSaveGuard = createCloudSaveGuard(window);
let gmConsole = null;
let previewPointer = null;
const radiusControl = $('hunt-radius');
for (const radius of HUNT_RADII) radiusControl.add(new Option(String(radius), String(radius)));
radiusControl.value = String(DEFAULT_HUNT_RADIUS);
let pendingJob = null, statDraft = {}, statReview = null;
let workspacePage = 'overview', workspaceSlot = 'weapon', workspaceOpen = false, inspectedId;
let selectedComboSlot = null, selectedBuffSlot = null, gearBagMode = 'slot', skillJobFilter = 'all';
let workspaceGearFilters=newGearFilters(), workspaceTabEpoch=0, autoGearReview=null;
let multiSelect = false, tacticsExpanded = false, goalsExpanded = false, commandTab = 'orders';
let bagSlotFilter = 'all', currentHubTab = null;
let guideElementFilter = 'all', guideSearchQuery = '', codexSection = 'all';

let atlasRegion = '', atlasQuery = '', deploymentDraft = null;
let atlasLevel = '', atlasPlayable = false, atlasFromDeployment = false;
let activeMapRegion = null, mapRegionOpener = null;
// GM tools are server-gated: the tab exists only while the signed-in
// account carries the GM flag (users.is_gm in Cloudflare D1). There is no
// client-side opt-in — gmEnabled mirrors session.isGm.
let gmEnabled = false;
const DISPLAY_KEY = 'ragna-tactics-display';
const mapPreview=id=>MAPS[id]?.towerInstance?'/assets/world-art/thanatos-tower/preview.webp':MAPS[id]?.importedSource?`/assets/imported-maps/${id}/preview.webp`:`/assets/world-art/${id}/preview.webp`;
function readDisplaySettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(DISPLAY_KEY));
    return {
      combatText: ['all', 'highlights', 'hidden'].includes(saved?.combatText) ? saved.combatText : 'all',
      cameraShake: saved?.cameraShake === true,
      combatSound: saved?.combatSound !== false,
      muteCharacterAttacks: saved?.muteCharacterAttacks === true,
      theme: normalizeTheme(saved?.theme),
    };
  } catch { return { combatText: 'all', cameraShake: false, combatSound: true, muteCharacterAttacks: false, theme: 'dark' }; }
}
const displaySettings = readDisplaySettings();
combatAudio.setMuted(!displaySettings.combatSound);
const characterAudioKey = () => `ragna-tactics:character-attack-audio:v1:${currentKeys.saveKey}`;
let attackAudioMutes = new Set();
function applyAttackAudioSettings() {
  combatAudio.setAttackMutes(displaySettings.muteCharacterAttacks, attackAudioMutes);
}
function loadCharacterAttackAudio() {
  let ids;
  try { ids = JSON.parse(localStorage.getItem(characterAudioKey())); } catch {}
  attackAudioMutes = new Set(Array.isArray(ids) ? state.characters.map(c=>c.id).filter(id=>ids.includes(id)) : []);
  applyAttackAudioSettings();
}
const unlockCombatAudio=()=>{
  if(ready&&displaySettings.combatSound&&combatAudio.context?.state!=='running')void combatAudio.unlock();
};
document.addEventListener('pointerdown',unlockCombatAudio,{passive:true});
document.addEventListener('keydown',unlockCombatAudio);
function setUiTheme(next, { animate = true, persistPref = true } = {}) {
  const theme = applyTheme(next, { animate });
  displaySettings.theme = theme;
  const btn = $('theme-toggle'), label = $('theme-toggle-label');
  if (btn) {
    btn.setAttribute('aria-pressed', String(theme === 'light'));
    btn.title = theme === 'light'
      ? 'Active: RO Frosted Glass · Click for Slate Mist Glass'
      : 'Active: Slate Mist Glass · Click for RO Frosted Glass';
  }
  if (label) label.textContent = theme === 'light' ? 'RO Frosted' : 'Charcoal Glass';
  if (persistPref) {
    try { localStorage.setItem(DISPLAY_KEY, JSON.stringify(displaySettings)); }
    catch { /* Noncritical device preference */ }
  }
  return theme;
}
setUiTheme(displaySettings.theme, { animate: false, persistPref: false });
// Chat layout is per device. Local notes live in the save; the shared feed does not.
let liveWorldChat = false, worldPollTimer = null, sendingWorldMessage = false;
const worldNetwork = (url, options) => fetch(url, {...options, signal:AbortSignal.timeout(8000)});
const worldFeed = createWorldFeed({
  getContext: () => liveWorldChat && ready && currentSession?.token ? {
    session:currentSession, visible:!document.hidden && !chatUi.minimized && chatUi.tab === 'world',
  } : null,
  read: ({session}, after) => cloudWorldFeed(getApiBase(), session.token, after, worldNetwork),
  changed: () => renderChat(),
});
function stopWorldChat() {
  liveWorldChat = false;
  clearInterval(worldPollTimer); worldPollTimer = null;
  sendingWorldMessage = false; worldFeed.reset();
}
function startWorldChat() {
  if (!liveWorldChat || worldPollTimer !== null) return;
  // The controller throttles network reads from the last actual request.
  // A shorter scheduling tick avoids doubling the delay after reopening chat.
  worldPollTimer = setInterval(() => worldFeed.poll(), 1000);
  worldFeed.poll();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) worldFeed.poll(); });
const CHAT_UI_KEY = 'ragna-tactics:chat-ui';
const CHAT_CATEGORIES = [['drop', 'Drop logs'], ['whisper', 'Whispers'], ['guild', 'Team'], ['friends', 'Friends'], ['system', 'System'], ['trade', 'Trade']];
const CHAT_LABELS = { world: 'World', whisper: 'Whisper', guild: 'Team', friends: 'Friend', system: 'System', trade: 'Trade', drop: 'Drop' };
const CHAT_SIZES = ['s', 'm', 'l'];
const chatUi = (() => {
  // Keep the phone's command deck/roster usable on first boot; honour saved preferences.
  const fallback = { tab: 'world', size: 'm', minimized: window.innerWidth <= 700, hidden: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(CHAT_UI_KEY) || '{}');
    return {
      tab: ['world', 'whisper', 'guild', 'friends'].includes(saved?.tab) ? saved.tab : fallback.tab,
      size: CHAT_SIZES.includes(saved?.size) ? saved.size : fallback.size,
      minimized: typeof saved?.minimized === 'boolean' ? saved.minimized : fallback.minimized,
      hidden: Object.fromEntries(CHAT_CATEGORIES.map(([id]) => [id, saved?.hidden?.[id] === true])),
    };
  } catch { return fallback; }
})();
let socialCapabilities = {accountGuilds:false,accountSocial:false,friendsBroadcast:false}, showLocalSocial = false, guildManagement = null, friendsManagement = null;
function socialRequest(run) {
  if (!ready || !currentSession?.token || currentSession.mode !== 'cloud') return Promise.reject(new Error('Sign in to continue.'));
  return run(getApiBase(),currentSession.token);
}
const accountPanels = createAccountSocial({
  friendsChatOnly:true,
  guildMount:$('account-guild-mount'),
  socialMount:$('account-social-mount'),
  onOpenWhisper:()=>{ chatUi.tab='whisper'; showLocalSocial=false; saveChatUi(); chatKey=''; renderChat(); },
  api:{
    getGuild:()=>socialRequest((base,token)=>cloudGuild(base,token,worldNetwork)),
    mutateGuild:(action,data)=>socialRequest((base,token)=>cloudGuildAction(base,token,action,data,worldNetwork)),
    getGuildChat:()=>socialRequest((base,token)=>cloudGuildChat(base,token,worldNetwork)),
    postGuildChat:text=>socialRequest((base,token)=>cloudGuildPost(base,token,text,worldNetwork)),
    getFriends:()=>socialRequest((base,token)=>cloudFriends(base,token,worldNetwork)),
    getFriendsBroadcast:()=>socialRequest((base,token)=>cloudFriendsBroadcastFeed(base,token,worldNetwork)),
    postFriendsBroadcast:text=>socialRequest((base,token)=>cloudFriendsBroadcastPost(base,token,text,worldNetwork)),
    mutateFriends:(action,username)=>socialRequest((base,token)=>cloudFriendAction(base,token,action,username,worldNetwork)),
    getWhispers:(username,before)=>socialRequest((base,token)=>cloudWhispers(base,token,username,before,worldNetwork)),
    postWhisper:(username,text)=>socialRequest((base,token)=>cloudWhisperPost(base,token,username,text,worldNetwork)),
  },
});
function accountChatOffered(tab=chatUi.tab) {
  return !!(ready && currentSession?.mode === 'cloud' && currentSession.token &&
    (tab === 'guild' ? socialCapabilities.accountGuilds :
      (tab === 'friends' || tab === 'whisper') && socialCapabilities.accountSocial));
}
function syncAccountChat() {
  const offered = accountChatOffered();
  const active = offered && !showLocalSocial;
  accountPanels.sync({username:ready && currentSession?.mode==='cloud' ? currentSession.username : '',
    ...socialCapabilities, tab:active ? chatUi.tab : 'world', visible:active && !chatUi.minimized && !document.hidden});
  return {offered,active};
}
function clearAccountChat() {
  dismissAccountManagement();
  socialCapabilities = {accountGuilds:false,accountSocial:false,friendsBroadcast:false};
  showLocalSocial = false;
  accountPanels.sync({username:'',...socialCapabilities,tab:'world',visible:false});
}
document.addEventListener('visibilitychange',syncAccountChat);
function saveChatUi() {
  try { localStorage.setItem(CHAT_UI_KEY, JSON.stringify(chatUi)); }
  catch { /* Noncritical device preferences must not interrupt chat or gameplay. */ }
}
$('atlas-count').textContent = ATLAS_SIZE + ' destinations';
let toastTimer, accumulator = 0, lastTime = performance.now(), lastUI = 0, lastMinimap = 0, lastSave = performance.now(), inspectorKey = '', lastMapSig = null;
const modal = $('modal');
let tavern;
// Display live contracts and guard sensitive trade-ins without changing the simulation.
const bountyGoal = entry => BOUNTIES[entry.id]?.count ?? 0;
const bountyZeny = entry => BOUNTIES[entry.id]?.zeny ?? 0;
const gearSaleNeedsConfirmation = item => Boolean(item?.refine>0||item?.cards?.some(Boolean)||item?.affixes?.length);
// Keep existing group commands intact. A single selected field actor gets
// manual input; verified localhost fixtures also exercise the lab path.
const localManualFieldLab=()=>currentSession?.mode==='test'&&/^combat-lab-manual-field-(melee|bow|ground|support|mobility|self)$/.test(currentSession.profileId);
const manualFieldMode=()=>Boolean(ready&&renderer&&!soloActive&&!mapTransition&&
  (localManualFieldLab()||combatView()?.characters.filter(c=>selected.has(c.id)&&c.mapId===renderer.mapId&&c.hp>0).length===1));
let manualFieldTouchAim=null;
const combatView=()=>towerPilotLive?.view??state;
const manualActor=()=>state&&renderer?combatView().characters.find(c=>selected.has(c.id)&&c.mapId===renderer.mapId&&c.hp>0)??null:null;
const manualHotbar=createManualHotbar({
  state:combatView,actor:manualActor,mapId:()=>renderer?.mapId,
  canUse:()=>ready&&writable&&!settling&&!mapTransition&&!tavern?.open&&!modal.open&&!workspaceOpen&&$('auto-popover').hidden,
  issue,lockedEnemy:unit=>lockedEnemyFor(unit),rememberEnemy:(c,id)=>rememberManualEnemy(c,combatView().maps[c.mapId]?.monsters.find(m=>m.id===id)),notify:toast,refresh:renderUI,
  clearOrder:()=>{orderMode=null;manualFieldTouchAim=null;},explicitTarget:manualFieldMode,
  showAssign:(c,content)=>showModal('Manual skill shortcuts',content+modalError,c.name+' · HOTBAR'),
});
function consumeManualAim(point,enemy,hero){return manualHotbar.consume(point,enemy,hero);}

// The redesigned interface is the only interface on every host and URL.
let modalOpener = null, modalBackdropDown = false;
function showWardrobe({preferred,tavernLimit} = {}) {
  if(!state?.characters.length||!sprites)return;
  showModal('Wardrobe',wardrobeMarkup(state.characters)+modalError,
    tavern?.open?'TAVERN FITTING ROOM':'CHARACTER APPEARANCE');
  const fallback = selectedCharacters()[0];
  const preferredId = preferred ?? (tavern?.open && !(fallback?.hp > 0)
    ? state.characters.find(c=>c.hp>0)?.id ?? fallback?.id : fallback?.id);
  mountWardrobe($('camp-wardrobe'),{characters:state.characters,preferred:preferredId,
    sprites,nativeFor:job=>JOBS[job]?.native,jobName:job=>JOBS[job]?.name??job,
    onApply:(id,appearance)=>issue({type:'wardrobe-hair',ids:[id],appearance},{quiet:true}),tavernLimit});
}
function hubMarkup(page) {
  if (!page || page==='more') return '';
  const group=hudGroup(page);
  const entries=(group?.pages??[]).filter(([id])=>id!=='account-friends'||accountChatOffered('friends'));
  return `<nav class="hub-tabs field-hud-nav" aria-label="Game menu">${hudButtons(page)}</nav>`+
    (entries.length>1||group?.id==='social'?`<nav class="hub-tabs hud-local-tabs" aria-label="${group.label} sections">${entries.map(([id,label])=>
      `<button type="button" data-hub-tab="${id}" ${id===page?'aria-current="page"':''}>${label}</button>`).join('')}</nav>`:'');
}
function showHudMore(){
  const links=HUD_DESTINATIONS.slice(3).map(({id,label,pages})=>
    `<button type="button" data-hub-tab="${id==='camp'?'refine':pages[0][0]}"><span>${label}</span></button>`).join('');
  showModal('More',`<nav class="hud-more-grid" aria-label="More destinations">${links}<button type="button" data-hub-tab="help"><span>Help</span></button></nav>`,'GAME MENU',{hub:'more'});
}
function html(id, content) { const el = $(id); if (el && el.innerHTML !== content) el.innerHTML = content; }
function toast(message) { $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4500); }
let firstRunGuideStep = 0;
function showFirstRunGuide(step=0) {
  firstRunGuideStep = step;
  const page = firstRunGuide(step);
  showModal(page.heading, page.markup, 'QUICK START');
  modal.dataset.page = 'first-run-guide';
  const title = $('modal-title');
  title.tabIndex = -1;
  title.focus({preventScroll:true});
}
function showModal(title, content, eyebrow = 'MANAGEMENT', { hub = null } = {}) {
  clearOwnerMonitor();
  if(restockPopup?.open)closeRestockPopup({restore:false});
  pendingRestock=null;
  statReview = null;
  manualHotbar.cancel();
  if (hub !== 'merchant') {tradeConfirmUid = ''; autoSaleDraft=null; autoSaleReview=null; materialAutoDraft=null; materialAutoReview=null;}
  if (!['bag','refine','enchant'].includes(hub)) { forgeResult = null; stopForgeCue(); }
  closeAutoBattle();
  const wasOpen = modal.open;
  const prevHub = currentHubTab;
  if (!wasOpen) modalOpener = document.activeElement;
  currentHubTab = hub;
  modal.classList.remove('character-dialog', 'monitor-dialog', 'atlas-dialog', 'deployment-dialog', 'gm-dialog', 'hub-dialog', 'world-hub-dialog');
  if (hub) modal.classList.add('hub-dialog');
  modal.classList.toggle('full-interface',Boolean(hub));
  delete modal.dataset.forgeWorkspace;
  if(hub)modal.dataset.hudPage=hub;else delete modal.dataset.hudPage;
  if (['world','party','social'].includes(hudGroup(hub)?.id)||hub==='help') modal.classList.add('world-hub-dialog');
  $('modal-title').removeAttribute('tabindex');
  $('modal-title').textContent = title;
  $('modal-eyebrow').textContent = eyebrow;
  html('modal-hub-tabs', hubMarkup(hub));
  $('field-hud-nav').querySelectorAll('[data-hub-tab]').forEach(button=>{
    const current=button.dataset.hubTab===fieldHudPage(hub);
    if(current)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
  });
  const body = $('modal-body');
  dismissAccountManagement();
  body.innerHTML = content;
  if (!wasOpen || hub !== prevHub) { modal.scrollTop = 0; body.scrollTop = 0; }
  delete modal.dataset.page;
  if (!wasOpen) {
    modal.showModal();
    animateDialogOpen(modal);
  } else if (hub && prevHub && hub !== prevHub) {
    (modal.querySelector('.hud-local-tabs [aria-current="page"]')??modal.querySelector('[data-hub-tab][aria-current="page"]')??modal.querySelector('.hud-more-grid button'))?.focus({preventScroll:true});
    animateHubSection(body,{stationary:true});
  }
}
function error(message) { const el = $('modal-error'); if (modal.open && el) el.textContent = message; else toast(message); }
function closeModal() {
  if(restockPopup?.open){closeRestockPopup();return;}
  if((leaveSaving&&modal.dataset.page==='leave')||cloudResolution?.busy||cardCommitPending)return;
  pendingRestock=null;
  $('field-hud-nav').querySelectorAll('[aria-current]').forEach(button=>button.removeAttribute('aria-current'));
  if(cloudResolution&&modal.dataset.page==='cloud-resolution'){cloudResolution=null;releaseSaving=false;}
  tradeConfirmUid = ''; resetBulkSale(); autoSaleDraft=null; autoSaleReview=null; materialAutoDraft=null; materialAutoReview=null; autoGearReview=null; statReview=null; forgeResult = null; stopForgeCue();
  if (!modal.open || modal.classList.contains('is-closing')) return;
  clearOwnerMonitor();
  dismissAccountManagement();
  const opener=modalOpener, openerId=opener?.id;
  modalOpener=null; modalBackdropDown=false;
  animateDialogClose(modal, () => {
    modal.close();
    queueMicrotask(() => {
      if (modal.open) return;
      const target=opener?.isConnected?opener:(openerId&&$(openerId));
      if(target&&target!==document.body&&!modal.contains(target))target.focus({preventScroll:true});
    });
  });
}
function outsideModal(event) {
  if (event.target!==modal) return false;
  const {left,right,top,bottom}=modal.getBoundingClientRect();
  return event.clientX<left||event.clientX>=right||event.clientY<top||event.clientY>=bottom;
}
modal.addEventListener('pointerdown',event => {
  modalBackdropDown=event.button===0&&modal.classList.contains('hub-dialog')&&outsideModal(event);
});
modal.addEventListener('pointercancel',()=>{modalBackdropDown=false;});
modal.addEventListener('change',event=>{
  if(event.target.id==='tower-mode'){
    const mode=event.target.value;
    const best=towerPilotLobby?.progress?(mode==='endless'?towerPilotLobby.progress.endlessBest:towerPilotLobby.progress.regularBest):mode==='endless'?(state.milestones.towerEndlessBest??0):(state.milestones.towerWeekly?.best??0);
    const checkpoint=mode==='regular'&&best===100?96:resumeFloor(best,mode);
    // Avoid rendering an unbounded list for very deep Infinite progress.
    const first=Math.max(1,checkpoint-95),floors=Array.from({length:Math.floor((checkpoint-first)/5)+1},(_,i)=>first+i*5);
    if(first>1)floors.unshift(1);
    $('tower-start-floor').innerHTML=floors.map(f=>`<option value="${f}" ${f===checkpoint?'selected':''}>Floor ${f}</option>`).join('');
    $('tower-mode-progress').textContent=`${mode==='endless'?'Infinite best':'Regular best'}: ${best}`;
    warmSelectedTowerFloor();
    return;
  }

  if(event.target.id==='tower-start-floor'){warmSelectedTowerFloor();return;}
  if(event.target.matches('[data-bag-sort]')){
    bagOrder=event.target.value;bagPage=0;bag();
    modal.querySelector('[data-bag-sort]')?.focus({preventScroll:true});return;
  }
  if(!event.target.matches('[data-bag-recipient]'))return;
  bagRecipientId=event.target.value;
  html('bag-item-preview',bagItemPreview(bagActiveCharacter(),bagInspectUid));
  $('bag-recipient')?.focus({preventScroll:true});
});
modal.addEventListener('click',event=>{
  const dismiss=modalBackdropDown&&outsideModal(event);
  modalBackdropDown=false;
  if(dismiss)closeModal();
});
modal.addEventListener('cancel',event=>{event.preventDefault();closeModal();});
const modalError = '<div id="modal-error" class="modal-error" role="alert"></div>';
let cardSaveCapable=false, cardCommitPending=false, cardSlotEmptyConfirmed=false, cardCommitNeedsReload=false, cardStorageBlocked=false;
const cardProfileOptions={cardSaveProtocol:CARD_SAVE_PROTOCOL,potionCarryProtocol:POTION_CARRY_PROTOCOL,skillRankSaveProtocol:SKILL_RANK_SAVE_PROTOCOL,travelPackProtocol:TRAVEL_PACK_PROTOCOL,gearEnchantProtocol:1,fieldCardSaveProtocol:1};
let skillRefundReaderReady=false,jobCatchUpReaderReady=false,tavernV1=false;
let soloSaveV2=false,soloControlsEnabled=false,potionCarryV1=false,skillRankV1=false,expandedTravelPacks=false,gearEnchantV1=false,mixedEnchantRolls=false,fieldCardV1=false,fieldCardPilot=false,gearEnchantCost=0,fieldEnchantDust=false,plainEnchantDrops=false,forgeGearCatalog=false,armoryGearCatalog=false;
const carryWire=()=>({
  ...packSaveOption(),
  ...(potionCarryV1?{potionCarryProtocol:POTION_CARRY_PROTOCOL}:{}),
  ...(skillRankV1?{skillRankSaveProtocol:SKILL_RANK_SAVE_PROTOCOL}:{}),
  ...(gearEnchantV1?{gearEnchantProtocol:1}:{}),
  ...(fieldCardV1?{fieldCardSaveProtocol:1}:{})
});
const expandedSkillTraining=()=>currentSession?.mode==='test'||(skillRankV1&&cloudReady());
// Catch-up is admitted only after a compatible reader and checkpoint handshake.
const jobCatchUpReady=()=>currentSession?.mode==='test'||Boolean(jobCatchUpReaderReady&&skillRankV1&&cloudConflictGuard);
// Tavern management needs the compatible Worker reader before any roster mutation.
const tavernReady=()=>currentSession?.mode!=='cloud'||tavernV1;
setJobCatchUpAdmission(jobCatchUpReady);
const expandedCarry=()=>potionCarryV1&&cloudReady();
setExpandedSkillTrainingAdmission(expandedSkillTraining);
setFootwearRollAdmission(expandedSkillTraining);
// A fresh account must confirm its empty starting checkpoint before changing
// field counters or retiring legacy drops. The normal save path stays usable.
const tracksFieldEnchantDust=()=>fieldEnchantDust&&gearEnchantV1&&Number.isSafeInteger(cloudToken)&&cloudToken>0;
const unlocksForgeGear=()=>forgeGearCatalog&&gearEnchantV1&&Number.isSafeInteger(cloudToken)&&cloudToken>0;
setForgeGearAdmission(unlocksForgeGear);
setArmoryAdmission(()=>currentSession?.mode==='test'||(armoryGearCatalog&&gearEnchantV1&&cloudReady()&&!cloudSyncing&&!cardCommitPending&&
  hasCloudArmoryCheckpoint(getApiBase(localStorage),currentSession.token,currentSession.slot,cloudToken)));
setFieldEnchantAdmission(tracksFieldEnchantDust);
const tracksStagedFieldCards=()=>fieldCardPilot&&cloudReady()&&isProtectedCardSave(currentKeys)&&Number.isSafeInteger(cloudToken)&&cloudToken>0;
setStagedFieldTracking(()=>tracksStagedFieldCards());

setPlainEnchantDropsAdmission(()=>tracksFieldEnchantDust()&&plainEnchantDrops);
const fieldUtilityCount=(c,id)=>expandedTravelPacks?carriedSupply(c,id):supplyStock(state.inventory,id);
const packSaveOption=()=>expandedTravelPacks?{travelPackProtocol:TRAVEL_PACK_PROTOCOL}:{};
const useTravelPackTransport=()=>expandedTravelPacks&&cardSaveCapable;
const cardReadOptions=(capable,checkpoint)=>({checkpoint,cardSaveProtocol:(soloSaveV2||useTravelPackTransport())?2:capable?CARD_SAVE_PROTOCOL:undefined,...carryWire()});
function accountCardCloudOptions(keys,capable,guarded,checkpoint){
  const options=cardCloudOptions(keys,capable,guarded,checkpoint);
  return options?{...options,...((soloSaveV2||useTravelPackTransport())?{cardSaveProtocol:2}:{}),...carryWire()}:options;
}
// Admission and authoritative practice rendering are gated separately from
// the compatible save reader. Neither is advertised by the live Worker.
let soloActive=null,soloPulseBusy=false,soloNextPulse=0;
const soloMatch=createSoloMvpSession({
  getOwner:()=>currentSession,isForeground:()=>!document.hidden,
  request:(session,kind,action,body)=>cloudSoloMvpAction(getApiBase(),session.token,kind,action,(action==='start'||action==='settle')&&gearEnchantV1?{...body,gearEnchantProtocol:1,...(fieldCardV1?{fieldCardSaveProtocol:1}:{})}:body),
  readSave:session=>cloudGetSave(getApiBase(),session.token,session.slot,undefined,{checkpoint:true,cardSaveProtocol:2,...carryWire()}),
});
const canStartSoloControls=()=>soloControlsEnabled&&cloudReady()&&isProtectedCardSave(currentKeys);
const thanatosDeploymentError=ids=>{
  const crew=state.characters.filter(c=>ids.includes(c.id));
  const leader=crew.find(c=>state.parties.some(p=>p.id===c.partyId&&p.leaderId===c.id))??crew[0];
  return thanatosEntryError(crew,leader?.id);
};
const soloControlStatus=(message,seals=null,warning='',followup='')=>{
  const surface=$('solo-mvp-preview');
  if(!surface)return;
  surface.hidden=!message;
  for(const [id,text] of [['solo-mvp-status-text',message],['solo-mvp-attack-warning',warning],['solo-mvp-followup-warning',followup]]){
    const node=$(id);
    if(node.textContent!==text)node.textContent=text;
    node.hidden=!text;
  }
  $('solo-mvp-assign-seals').hidden=seals?.phase!=='shielded';
};
function closeSoloControls(){
  soloActive=null;soloNextPulse=0;soloMatch.close();soloControlStatus('');
}
async function beginSoloControls(intent){
  if(intent.conflict){error('Select one party or one adventurer for a solo MVP.');return;}
  if(intent.kind==='thanatos'){
    const crew=state.characters.filter(c=>c.mapId===intent.mapId);
    const eligibility=thanatosEntryError(crew,intent.leader);
    if(eligibility){error(eligibility);return;}
  }
  const pending={...intent};
  soloActive=pending;
  $('boss-status').hidden=true;
  soloControlStatus('Confirming the saved party…');
  try{
    let pinned;
    const confirmSavedParty=async session=>{
      if(pinned)return pinned;
      if(!persist())throw Error('Could not prepare a cloud checkpoint.');
      await syncCloudSave(true);
      if(session!==currentSession||soloActive!==pending||cloudConflict)throw Error('Cloud checkpoint changed.');
      const remote=await cloudGetSave(getApiBase(),session.token,1,undefined,{checkpoint:true,cardSaveProtocol:2,...carryWire()});
      const saved=remote.envelope?.state;
      if(!saved||remote.checkpoint!==cloudToken||!intent.ids.every(id=>saved.characters.some(c=>c.id===id&&c.mapId===intent.mapId)))
        throw Error('The cloud did not confirm this deployed party.');
      pinned=remote.checkpoint;
      return pinned;
    };
    let result=await soloMatch.start({...intent,restart:true,confirmSavedParty});
    if(result.phase==='receipt'){
      // The Worker still independently checks the saved generation and the
      // native respawn not-before time. A retreat never spends a card roll.
      result=await soloMatch.start({...intent,nextAfter:result.id,confirmSavedParty});
    }
    if(soloActive!==pending)return;
    if(result.phase==='receipt'){closeSoloControls();toast('This fight already has a recorded result.');return;}
    pending.frame=result.frame;pending.view=null;pending.maximumHp=result.hp;pending.crew=new Set(result.frame.party.map(c=>c.id));
    soloControlStatus('Solo MVP · cloud party confirmed');
  }catch(e){if(soloActive===pending){closeSoloControls();error(e.message);}}
}
async function saveSoloOutcome(pending){
  const session=currentSession,keys=currentKeys;
  try{
    if(pending.offMapDirty&&!pending.offMapConfirmed){
      if(pending.flushRevision===undefined){
        if(!persist(undefined,{soloFinish:true}))throw Error('Could not preserve off-map progress.');
        pending.flushRevision=checkpointRevision;
      }
      if(!await syncCloudSave(true))throw Error('The cloud has not confirmed off-map progress.');
      pending.offMapConfirmed=true;
    }
    const result=await soloMatch.settle();
    if(!result||soloActive!==pending||session!==currentSession||keys!==currentKeys)return;
    if(result.save){
      const raw=JSON.stringify(result.save.envelope);
      const verified=decodeSave(raw);
      // Write and verify the exact returned bytes before advancing lineage.
      // An interruption cannot mark an older snapshot as a newer checkpoint.
      try{
        if(overflowSaves.hasProtectedMeta(keys.saveKey))await overflowSaves.put(keys.saveKey,raw,{held:false});
        else localStorage.setItem(keys.saveKey,raw);
        if(savedDevice.getItem(keys.saveKey)!==raw)throw Error('Local cloud readback mismatch.');
        if(session!==currentSession||keys!==currentKeys||soloActive!==pending)return;
        await rememberCheckpoint(keys,result.save.checkpoint);
      }catch{
        // The cloud copy is already committed; no stale local continuation.
        cloudConflict=true;cloudWriteAllowed=false;cardCommitNeedsReload=true;
        soloControlStatus('Reward saved to cloud. Reload the game to continue.');
        return;
      }
      if(session!==currentSession||keys!==currentKeys||soloActive!==pending)return;
      cloudToken=result.save.checkpoint;
      state=verified.state;
      checkpointRevision++;checkpointProgress=cloudSaveGuard.revision;
      cloudCheckpointRevision=checkpointRevision;
      cloudSaveGuard.confirm(checkpointProgress);
      clearUnconfirmedExit(savedDevice,keys);
      lastSave=performance.now();
      $('save-status').textContent='Cloud save confirmed';
    }
    const text=result.receipt.clear?(result.receipt.won?'MVP card added · Cloud save confirmed':'MVP rewards · Cloud save confirmed'):'Solo MVP ended';
    closeSoloControls();renderUI();renderWorkspace();toast(text);
    // Auto-advance remains suspended until the restored game draws a new frame.
  }catch(e){
    if(soloActive===pending){
      const attempts=pending.resultRetries=(pending.resultRetries??0)+1;
      if([400,401,403,404,409,413,422,428].includes(e?.status)||/Cloud save changed|does not match/.test(e.message)||attempts>3){
        soloControlStatus('Result needs a fresh cloud check. Reload to recover the fight or its saved reward.');
      }else{
        soloControlStatus('Result not confirmed · '+e.message);
        pending.retryAt=performance.now()+2500;
      }
    }
  }
}
function pulseSoloControls(now){
  const pending=soloActive;
  if(!pending?.frame||soloPulseBusy||now<soloNextPulse)return;
  if(pending.done){
    if(pending.retryAt!==undefined&&now>=pending.retryAt){
      delete pending.retryAt;void saveSoloOutcome(pending);
    }
    return;
  }
  soloPulseBusy=true;soloNextPulse=now+400;
  void soloMatch.pulse().then(result=>{
    if(!result||soloActive!==pending)return;
    pending.frame=result.frame;pending.view=null;
    if(result.phase!=='finished'){
      const cast=result.frame.telegraph;
      const seals=result.frame.seals;
      if(seals?.phase==='shielded'){
        const resonance=pending.kind==='thanatos'&&Boolean(cast?.cleaveTarget);
        const shield='Soul Shield · '+Math.min(seals.occupied,seals.required)+' / '+seals.required+' seals';
        const hold=seals.hold>0?' · '+seals.hold.toFixed(1)+' / '+SEAL_HOLD_SECONDS.toFixed(1)+'s':'';
        soloControlStatus(shield+hold,seals,cast?castWarning(cast,pending.mapId,!resonance):'',
          resonance?'Party-wide follow-up: Soul Resonance':'');
      }else{
        soloControlStatus(cast?'Solo MVP · '+castWarning(cast,pending.mapId):
          'Solo MVP · '+number(result.frame.boss.hp)+' / '+number(pending.maximumHp)+' HP');
      }
    }
    if(result.phase==='finished'){
      pending.done=true;
      soloControlStatus('Confirming the fight result with the cloud…');
      void saveSoloOutcome(pending);
    }
  }).catch(e=>{
    if(soloActive===pending&&!document.hidden){
      if(e?.status===409){
        pending.done=true;
        soloControlStatus('Fight interrupted. Reload to restart from full boss HP. Your last cloud save is safe.');
      }else{
        soloControlStatus('Solo MVP paused · '+e.message);
        soloNextPulse=performance.now()+2500;
      }
    }
  }).finally(()=>{soloPulseBusy=false;});
}
const asyncCardMutation=type=>isCardSaveMutation(type)||(soloSaveV2&&type==='gear-card');
const allowCardMutation=()=>!towerLive&&!soloActive&&!cardCommitNeedsReload&&hasCloudProgress()&&isProtectedCardSave(currentKeys)&&cardSaveCapable&&cloudConflictGuard&&cloudWriteAllowed&&!cloudConflict&&(cloudToken!==null||cardSlotEmptyConfirmed);
function issue(cmd, { close = false, quiet = false } = {}) {
  if(cardCommitNeedsReload)return false;
  if(asyncCardMutation(cmd.type))return false; // These use commitCardChange(), never the ordinary browser-first path.
  if(releaseSaving||fieldAwardFreeze) return false;
  if (!writable || settling || resumeJob || resumeRetry || tabAway.pending || document.hidden || (mapTransition && ['move', 'rally', 'focus', 'mvp-move', 'mvp-hold','thanatos-assign-seals'].includes(cmd.type))) return false;
  const before = hasCloudProgress() ? savedProgressKey(state) : null;
  const ids = cmd.ids || [...selected];
  if(cmd.type==='promote'&&!jobCatchUpReady()){
    const c=state.characters.find(v=>v.id===ids[0]);
    if(c&&c.job!=='novice'&&c.jobLevel<JOBS[c.job].jobLevelCap){
      error('Connect to a compatible game session for early promotion, or reach job cap first.');return false;
    }
  }
  if(['tavern-store','tavern-recall','tavern-dismiss'].includes(cmd.type)&&!tavernReady()){
    error('Connect to a compatible game session to manage the Tavern roster.');return false;
  }
  const sourceMap=cmd.mapId||renderer.mapId;
  if(towerPilotLive){
    if(towerPilotLive.stairWalk||sourceMap!==towerPilotLive.mapId||!['move','focus','hold','resume','manual-skill','manual-skill-cancel'].includes(cmd.type)||
       !ids.length||!ids.every(id=>towerPilotLive.party.has(id)))return false;
    return towerPilotLive.client.order({type:cmd.type,ids,point:cmd.point,targetTowerId:cmd.targetId,skillId:cmd.skillId,allyId:cmd.allyId,individual:cmd.individual??ids.length===1});
  }
  if(towerLive){
    const allowed=['move','focus','hold','resume','manual-skill','manual-skill-cancel','manual-hotbar-slot','tactic','tactic-config','auto-battle','supply-use'];
    if(towerLive.stairWalk||!allowed.includes(cmd.type)||sourceMap!==towerLive.fight.mapId||!ids.length||!ids.every(id=>towerLive.fight.run.party.includes(id))){
      error('Finish your Tower run before changing other guild settings.');return false;
    }
  }
  if(soloActive){
    const order=sourceMap===soloActive.mapId&&soloActive.frame&&!soloActive.done
      ?soloMvpOrder({...cmd,individual:cmd.individual??ids.length===1},ids,soloActive):null;
    if(!order)return false;
    const pending=soloActive;
    void soloMatch.order(order).then(result=>{if(result?.frame&&soloActive===pending){pending.frame=result.frame;pending.view=null;}},e=>error(e.message));
    return true;
  }
  if(canStartSoloControls()&&cmd.type==='deploy'&&sourceMap==='thanatos-tower'){
    const crewIds=cmd.partyId?state.characters.filter(c=>c.partyId===cmd.partyId).map(c=>c.id):ids;
    const eligibility=thanatosDeploymentError(crewIds);
    if(eligibility){error(eligibility);return false;}
  }
  if(canStartSoloControls()&&cmd.type==='focus'){
    const intent=soloMvpIntent(state,cmd,sourceMap,ids);
    if(intent){void beginSoloControls(intent);return true;}
  }
  const message = command(state, { individual:ids.length === 1, ...cmd, ids, ...(towerLive?{mapId:sourceMap}:{}),
    ...(expandedCarry()?{potionCarryProtocol:POTION_CARRY_PROTOCOL}:{}),
    ...((expandedTravelPacks&&['supply-transfer','supply-use','potion-buy','supply-restock','auto-supply'].includes(cmd.type))?packSaveOption():{}) });
  if (message) { error(message); return false; }
  if (before !== null && before !== savedProgressKey(state)) noteCloudProgress(true);
  // Accepted movement/hunt orders pulse at their actual world destination —
  // deliberately distinct from the button press animation.
  if (cmd.point && ['move', 'rally', 'mvp-move'].includes(cmd.type)) renderer.pulseOrder(cmd.mapId || renderer.mapId, cmd.point, cmd.type==='mvp-move'?'move':cmd.type);
  if (close) closeModal();
  if (/^(gear-|refine-gear|tavern-(?:store|recall|dismiss)$)/.test(cmd.type)) invalidateGearWorkbench();
  if (!quiet) toast({ party: 'Party formed. Deploy it as one group from the Party section.', 'party-join': 'Adventurers joined the party.', disband: 'Party disbanded.', 'potion-buy': 'Red Potions bought.', split: 'Selected adventurers are now independent.', resume: 'Farming assignments resumed.', hold: 'Holding position. Nearby enemies will be engaged.', retreat: 'Returning to camp. Move to cancel.', recover: 'Rested and ready for the next expedition.', promote: 'Job advancement complete. Your adventurer is ready for a new path.', recruit: 'A new Novice joined your roster.' }[cmd.type] || 'Orders received.');
  if(cmd.type==='wardrobe-hair')tavern?.refreshRoster();
  persist(); renderUI(); renderWorkspace();
  if(canStartSoloControls()&&cmd.type==='deploy'){
    const intent=soloMvpIntent(state,cmd,sourceMap,ids);
    if(intent)void beginSoloControls(intent);
  }
  return true;
}
 function hasCloudProgress() {
  return currentSession?.mode === 'cloud' && Boolean(currentSession.token) && !previewHost && !loginDemo;
}
function noteCloudProgress(explicit = false) {
  if (!state || !hasCloudProgress()) return;
  const measured = farmProgressKey(state);
  if (explicit || (measuredFarmProgress !== null && measured !== measuredFarmProgress)) cloudSaveGuard.change();
  measuredFarmProgress = measured;
}
function persist(checkpoint,{soloFinish=false,pilotFinish=false}={}) {
  if((soloActive?.frame&&!soloFinish)||(towerPilotLive&&!pilotFinish))return false;
  if (!writable || !state || settling || cardCommitPending || cardCommitNeedsReload || (!isProtectedCardSave(currentKeys)&&hasProtectedCardProgress(state))) return false;
  // Closing a hidden tab must retain its last simulated checkpoint time.
  noteCloudProgress();
  try {
    saveGame(localStorage, towerSaveProjection(state), (typeof checkpoint === 'number' ? checkpoint : tabAway.checkpoint) ?? Date.now(), currentKeys);
    saveError = false;
    checkpointRevision++;
    checkpointProgress = cloudSaveGuard.revision;
    if(hasCloudProgress()&&cloudSaveGuard.pending)holdUnconfirmedExit(savedDevice,currentKeys);
    $('save-status').textContent = cloudConflict?'Saved in this browser · cloud sync paused'
      : hasCloudProgress() ? (cloudWriteAllowed?'Saved in this browser · cloud sync pending':'Saved in this browser · cloud unavailable')
      : 'Saved on this device';
    $('save-dot').style.background = '';
    lastSave = performance.now();
    return true;
  }
  catch (error) {
    localSaveFailure=isSaveStorageQuotaError(error)?'local-full':'local-failed';
    lastSave=performance.now();
    if (!saveError) toast(exitSaveMessage({reason:localSaveFailure}));
    saveError=true;
    $('save-status').textContent=localSaveFailure==='local-full'?'Browser storage full':'Browser save failed · download backup';
    $('save-dot').style.background='#dfa18d';
    return false;
  }
}
function cloudReady() {
  return !cardCommitNeedsReload && currentSession?.mode === 'cloud' && currentSession.token && state && writable && cloudWriteAllowed && !cloudConflict && (!isProtectedCardSave(currentKeys)||cloudToken!==null||cardSlotEmptyConfirmed) && Boolean(accountCardCloudOptions(currentKeys,cardSaveCapable,cloudConflictGuard,cloudToken));
}
// Album mutations and duplicate consumption are committed only after the
// compatible endpoint acknowledges the same CAS version and reads it back.
async function rememberCheckpoint(keys, checkpoint) {
  if(!Number.isSafeInteger(checkpoint)||checkpoint<=0)return;
  if(overflowSaves.hasProtectedMeta(keys.saveKey))
    await overflowSaves.setProtectedMeta(keys.saveKey,'lineage',checkpoint);
  else rememberCloudCheckpoint(localStorage,keys,checkpoint);
}
async function setCardMutationIntent(keys, marker) {
  if(overflowSaves.hasProtectedMeta(keys.saveKey))
    await overflowSaves.setProtectedMeta(keys.saveKey,'intent',marker);
  else localStorage.setItem(cardMutationMetaKey(keys),marker);
  if(savedDevice.getItem(cardMutationMetaKey(keys))!==marker)throw new Error('Pending change is not saved on this device.');
}
async function clearCardMutationIntent(keys) {
  try {
    if(overflowSaves.hasProtectedMeta(keys.saveKey))await overflowSaves.setProtectedMeta(keys.saveKey,'intent',null);
    else localStorage.removeItem(cardMutationMetaKey(keys));
  }
  catch { /* Preserve the marker for recovery when cleanup is unavailable. */ }
}
async function commitCardChange(cmd) {
  if(!asyncCardMutation(cmd.type)||!allowCardMutation()||!canSaveRelease()||releaseSaving||cloudSyncing||exitSyncAttempt){
    error('Wait for cloud sync, then try again.');
    return false;
  }
  const session=currentSession, keys=currentKeys, before=state, api=getApiBase(), checkpoint=cloudToken;
  const options=accountCardCloudOptions(keys,cardSaveCapable,true,checkpoint);
  if(!options)return false;
  releaseSaving=true;
  cardCommitPending=true;
  let attempted=false, acknowledged=false;
  try {
    const staged=structuredClone(before);
    const problem=command(staged,cmd);
    if(problem){error(problem);return false;}
    const raw=encodeSave(staged), verified=decodeSave(raw);
    const payload=JSON.parse(raw);
    if(savedProgressKey(staged)===savedProgressKey(before))return true;
    const digest=await cardMutationDigest(raw);
    const marker=JSON.stringify({expectedCheckpoint:checkpoint,digest,nonce:crypto.randomUUID()});
    // Read back the tiny intent before making the request. A quota failure
    // cannot leave an untraceable browser-side replay or partial local spend.
    await setCardMutationIntent(keys,marker);
    modal.setAttribute('aria-busy','true');
    toast('Saving card changes to the cloud…');
    attempted=true;
    const ack=await cloudPutSave(api,session.token,session.slot,payload,cloudReviewFetch,{codec:negotiatedSaveCodec,...options});
    if(ack?.ok!==true||ack.savedAt!==payload.savedAt||!Number.isSafeInteger(ack.checkpoint)
      ||ack.checkpoint<=Number(checkpoint))throw new Error('Invalid cloud acknowledgement.');
    acknowledged=true;
    const read=await cloudGetSave(api,session.token,session.slot,cloudReviewFetch,cardReadOptions(true,true));
    const remote=decodeSave(JSON.stringify(read.envelope));
    if(read.checkpoint!==ack.checkpoint||remote.savedAt!==payload.savedAt
      ||await cardMutationDigest(JSON.stringify(read.envelope))!==digest
      ||savedProgressKey(remote.state)!==savedProgressKey(verified.state))throw new Error('Cloud readback did not match.');
    if(session!==currentSession||keys!==currentKeys||state!==before)return false;
    // Durable identical cloud state is already verified; local quota failure
    // cannot discard it. Publish only now, never from an uncertain request.
    const overflowProtected=overflowSaves.hasProtectedMeta(keys.saveKey);
    await rememberCheckpoint(keys,read.checkpoint);
    if(overflowProtected){
      // Keep the intent until the same checkpoint survives reload without
      // needing enough localStorage for a second save body.
      await overflowSaves.put(keys.saveKey,raw,{held:false});
    }
    state=staged;
    cardCommitPending=false;
    cloudToken=read.checkpoint;
    cardSlotEmptyConfirmed=false;
    noteCloudProgress(true);
    if(overflowProtected){
      checkpointRevision++;checkpointProgress=cloudSaveGuard.revision;
      saveError=false;lastSave=performance.now();
      await clearCardMutationIntent(keys);
    }else if(persist())await clearCardMutationIntent(keys);
    else {checkpointRevision++;checkpointProgress=cloudSaveGuard.revision;cardCommitNeedsReload=true;}
    cloudCheckpointRevision=checkpointRevision;
    cloudOnlyAckRevision=checkpointRevision;
    cloudSaveGuard.confirm(checkpointProgress);
    clearUnconfirmedExit(savedDevice,keys);
    $('save-status').textContent='Cloud save confirmed';
    renderUI();renderWorkspace();
    return true;
  } catch (cause) {
    if(attempted&&session===currentSession&&keys===currentKeys){
      // An uncertain response might have committed, so don't retry from
      // the older memory snapshot or tell the player the action failed.
      const definitelyRejected=!acknowledged&&[400,401,403,404,409,413,415,428].includes(cause?.status);
      if(definitelyRejected) await clearCardMutationIntent(keys);
      else cardCommitNeedsReload=true; // Keep the intent; do not overwrite the confirmed prior checkpoint.
      cloudConflict=true;
      cloudWriteAllowed=false;
      $('save-status').textContent='Cloud sync paused · reload to verify card changes';
      error('The card change could not be confirmed. Reload to check the cloud before trying again.');
    }else {
      await clearCardMutationIntent(keys);
      error('The card change could not be prepared. Nothing was sent.');
    }
    return false;
  } finally {
    releaseSaving=false;
    cardCommitPending=false;
    modal.removeAttribute('aria-busy');
    reconcileTabVisibility();
  }
}
// Hold the click lock from the first synchronous turn, including the
// checkpoint flush. Stale buttons cannot enqueue a second paid action.
let forgeActionInFlight=false;
function startForgeAction(button){
  if(button.disabled||forgeActionInFlight||releaseSaving||cardCommitPending||cardCommitNeedsReload)return;
  const {uid,forgeEnchantAction:action}=button.dataset;
  const labels={roll:'Rolling…',accept:'Applying…',keep:'Keeping current roll…','claim-field':'Collecting…'};
  if(!Object.hasOwn(labels,action))return;
  const enabled=[...modal.querySelectorAll('[data-forge-enchant-action]:not(:disabled)')];
  const label=button.textContent;
  forgeActionInFlight=true;
  for(const control of enabled)control.disabled=true;
  button.textContent=labels[action];
  modal.setAttribute('aria-busy','true');
  void commitForgeEnchant(uid,action).finally(()=>{
    forgeActionInFlight=false;
    modal.removeAttribute('aria-busy');
    if(button.isConnected)button.textContent=label;
    if(!cardCommitNeedsReload)for(const control of enabled)if(control.isConnected)control.disabled=false;
  });
}
async function commitForgeEnchant(uid, action) {
  const c=bagActiveCharacter(), pending=['accept','keep'].includes(action), claim=action==='claim-field';
  if(!['roll','accept','keep','claim-field'].includes(action)||(!pending&&!gearEnchantCost)||!gearEnchantV1||!isProtectedCardSave(currentKeys)||!cloudReady()||
    !canSaveRelease()||soloActive||towerLive||(!claim&&(!c||c.mapId||c.status==='down'))||bagStation!=='refining')return;
  const item=availableForgeItems(c).find(it=>it.uid===uid);
  if(claim?(!fieldEnchantDust||!canClaimFieldEnchantDust(state)):
    (!item||item.affixes?.length||!!item.enchant?.pending!==pending||
    (!pending&&(state.inventory.materials?.[ENCHANT_MATERIAL]??0)<gearEnchantCost)))return;
  const before=state, keys=currentKeys, session=currentSession;
  const payload=claim?{action:'claim-field'}:{uid,itemId:item.itemId,expectedSequence:item.enchant?.sequence??0,
    ...(pending?{action:'settle',accept:action==='accept'}:{action:'roll',...(mixedEnchantRolls?{mixedEnchantRoll:true}:{})})};
  const saved=await saveForRelease();
  if(!saved.ok||before!==state||keys!==currentKeys||session!==currentSession||
    !Number.isSafeInteger(cloudToken)||cloudToken<=0||document.hidden){
    saved.release?.();
    error('Confirm your cloud save before enchanting. No roll was sent.');
    return;
  }
  const expectedCheckpoint=cloudToken;
  let marker=false, attempted=false;
  cardCommitPending=true;
  modal.setAttribute('aria-busy','true');
  $('save-status').textContent='Confirming Forge result…';
  try{
    await setCardMutationIntent(keys,JSON.stringify({kind:'gear-enchant',expectedCheckpoint}));
    marker=true;attempted=true;
    const ack=await cloudGearEnchant(getApiBase(localStorage),session.token,session.slot,{...payload,expectedCheckpoint,...(fieldCardV1?{fieldCardSaveProtocol:1}:{})},cloudReviewFetch);
    const stillCurrent=()=>keys===currentKeys&&session===currentSession&&before===state;
    const read=await readForgeCheckpoint(
      ()=>cloudGetSave(getApiBase(localStorage),session.token,session.slot,
        (url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(6000)}),cardReadOptions(true,true)),
      stillCurrent);
    if(!validForgeMutationReadback(expectedCheckpoint,ack,read)||
      await cardMutationDigest(JSON.stringify(ack.envelope))!==await cardMutationDigest(JSON.stringify(read.envelope)))
      throw new Error('Forge checkpoint did not match.');
    if(keys!==currentKeys||session!==currentSession||before!==state)return;
    const raw=JSON.stringify(read.envelope), remote=decodeSave(raw);
    // The Forge changes an inventory copy, not the live simulation snapshot.
    // Keep the same in-memory roster/timers; verify cloud before publishing.
    const changed=remote.state.inventory.gearItems.find(it=>it.uid===uid)||
      remote.state.characters.flatMap(unit=>Object.values(unit.gear||{})).find(it=>it?.uid===uid);
    if(claim){
      if(!Number.isSafeInteger(ack.dust)||ack.dust<0||!Number.isSafeInteger(ack.processed)||ack.processed<1||
        !fieldEnchantLedger(remote.state)||!remote.state.inventory.fieldEnchantClaimed)throw new Error('Invalid Dust collection receipt.');
    }else if(!changed?.enchant||changed.enchant.sequence!==payload.expectedSequence+Number(!pending)||
      !!changed.enchant.pending===pending)throw new Error('Forge item did not match.');
    await rememberCheckpoint(keys,read.checkpoint);
    try{
      if(overflowSaves.hasProtectedMeta(keys.saveKey))await overflowSaves.put(keys.saveKey,raw,{held:false});
      else localStorage.setItem(keys.saveKey,raw);
    }catch{ /* Cloud is already confirmed. Keep the recovery marker. */ }
    if(claim)state.inventory.fieldEnchantClaimed=remote.state.inventory.fieldEnchantClaimed;
    else item.enchant=changed.enchant;
    invalidateGearWorkbench();
    state.inventory.materials[ENCHANT_MATERIAL]=remote.state.inventory.materials[ENCHANT_MATERIAL]??0;
    if(savedDevice.getItem(keys.saveKey)===raw)await clearCardMutationIntent(keys);
    cloudToken=read.checkpoint;
    noteCloudProgress(true);
    checkpointRevision++;checkpointProgress=cloudSaveGuard.revision;
    cloudCheckpointRevision=checkpointRevision;cloudOnlyAckRevision=checkpointRevision;
    cloudSaveGuard.confirm(checkpointProgress);
    clearUnconfirmedExit(savedDevice,keys);
    $('save-status').textContent='Cloud save confirmed';
    toast(claim?(ack.dust?`Collected ${number(ack.dust)} Enchanting Dust.`:'No Dust from these kills. Keep hunting.'):pending?(payload.accept?'Enchant applied.':'Kept the current enchant.'):'New roll ready. Apply it or keep your current enchant.');
    if(modal.open&&['bag','refine','enchant'].includes(currentHubTab)&&bagStation==='refining'){
      const wasOpen=modal.querySelector('[data-forge-enchant-preview]')?.open;
      bag();
      const panel=modal.querySelector('[data-forge-enchant-preview]');
      if(claim){
        if(panel&&wasOpen)panel.open=true;
        (modal.querySelector('[data-forge-enchant-action="claim-field"]:not(:disabled)')||
          modal.querySelector('#forge-picker-query'))?.focus({preventScroll:true});
      }
      else if(panel){if(panel.tagName==='DETAILS')panel.open=true;(panel.querySelector('[data-forge-enchant-action]:not(:disabled)')||panel.querySelector('summary'))?.focus({preventScroll:true});}
    }
    renderUI();
  }catch{
    if(attempted){
      cardCommitNeedsReload=true;cloudConflict=true;cloudWriteAllowed=false;
      $('save-status').textContent='Cloud sync paused · reload to verify enchanting';
      error('Reload to check the cloud before trying again. The Forge will not repeat the roll.');
    }else{
      if(marker)await clearCardMutationIntent(keys);
      $('save-status').textContent='Cloud save confirmed';
      error('The Forge could not prepare the save. Nothing was sent.');
    }
  }finally{
    cardCommitPending=false;modal.removeAttribute('aria-busy');saved.release?.();
    reconcileTabVisibility();
  }
}
function cloudCheckpointIsCurrent() {
  return (!saveError || cloudOnlyAckRevision === checkpointRevision) && cloudCheckpointRevision === checkpointRevision && !cloudSaveGuard.pending;
}
// One PUT per periodic/explicit save, never one per action or tab change.
// An explicit flush waits for an older upload and can then send the latest local
// checkpoint. An old response must not clear the warning for newer progress.
async function syncStagedFieldAward({session,keys,envelope,options,sentRevision,verifiedMemorySnapshot}){
  if(!isProtectedCardSave(keys)||!Number.isSafeInteger(options.expectedCheckpoint)||options.expectedCheckpoint<=0)return false;
  const pilotAtStart=fieldCardPilot;
  const snapshot=state;
  const before=JSON.stringify(snapshot);
  const api=getApiBase(localStorage), nonce=crypto.randomUUID();
  const marker={kind:'field-card-award',nonce,expectedCheckpoint:options.expectedCheckpoint,issuedAt:Date.now()};
  const stays=()=>session===currentSession&&keys===currentKeys&&state===snapshot&&
    pilotAtStart===fieldCardPilot&&checkpointRevision===sentRevision&&JSON.stringify(state)===before;
  const wire={...options,cardSaveProtocol:2,gearEnchantProtocol:1,fieldCardSaveProtocol:1};
  if(fieldAwardFreeze||cardCommitPending)return false;
  const frozen=Symbol('field award');
  fieldAwardFreeze=frozen;
  cardCommitPending=true;
  let intentDurable=false;
  try{
    await setCardMutationIntent(keys,JSON.stringify(marker));
    intentDurable=true;
    if(!stays()){await clearCardMutationIntent(keys);return false;}
    // A timeout can mean the write committed. Only retry reads, never a paid
    // or randomized write. The stored receipt proves the exact request.
    let ack=null, writeError=null;
    try{
      ack=await cloudPutSave(api,session.token,session.slot,envelope,cloudReviewFetch,
        {codec:negotiatedSaveCodec,...wire,fieldClaimNonce:nonce,fieldClaimIssuedAt:marker.issuedAt});
    }catch(error){writeError=error;}
    const read=await readForgeCheckpoint(
      ()=>cloudGetSave(api,session.token,session.slot,cloudReviewFetch,{...wire,checkpoint:true}),stays);
    if(!stays())throw new Error('Field card save context changed.');
    const resolution=resolveFieldCardRecovery(marker,read);
    if(resolution==='not-written'&&[400,401,403,404,413,422,428].includes(writeError?.status)){
      await clearCardMutationIntent(keys);
      $('save-status').textContent='Saved in this browser · cloud sync pending';
      return false;
    }
    if(resolution!=='committed'||(ack&&(ack.ok!==true||ack.checkpoint!==read.checkpoint))||
       read.envelope.savedAt!==envelope.savedAt)throw new Error('Field card checkpoint could not be verified.');
    const raw=JSON.stringify(read.envelope), remote=decodeSave(raw).state;
    // Claim processing owns only these cards and its receipt, not the current
    // battle renderer, roster objects, or progress outside the submitted save.
    const earned=[];
    for(const id of ['ferus','uzhas']){
      const count=remote.inventory.cards[id]??0, previous=envelope.state.inventory.cards[id]??0;
      if(count<previous||!Number.isSafeInteger(count))throw new Error('Field card count could not be verified.');
      if(count>previous)earned.push(CARDS[id].name+(count-previous>1?' ×'+number(count-previous):''));
    }
    await rememberCheckpoint(keys,read.checkpoint);
    if(!stays())throw new Error('Field card save context changed.');
    try{
      if(overflowSaves.hasProtectedMeta(keys.saveKey))await overflowSaves.put(keys.saveKey,raw,{held:false});
      else localStorage.setItem(keys.saveKey,raw);
    }catch{ /* Verified cloud already owns the checkpoint; retain the intent. */ }
    if(!stays())throw new Error('Field card save context changed.');
    for(const id of ['ferus','uzhas']){
      if(Object.hasOwn(remote.inventory.cards,id))state.inventory.cards[id]=remote.inventory.cards[id];
      if(Object.hasOwn(remote.collection.cards,id))state.collection.cards[id]=remote.collection.cards[id];
    }
    state.inventory.stagedFieldClaimed=remote.inventory.stagedFieldClaimed;
    state.inventory.stagedFieldReceipt=remote.inventory.stagedFieldReceipt;
    state.inventory.stagedFieldHistory=remote.inventory.stagedFieldHistory;
    cloudToken=read.checkpoint;
    fieldCardV1=true;
    cardSlotEmptyConfirmed=false;
    noteCloudProgress(true);
    checkpointRevision++;checkpointProgress=cloudSaveGuard.revision;
    cloudCheckpointRevision=checkpointRevision;
    cloudOnlyAckRevision=verifiedMemorySnapshot?checkpointRevision:-1;
    cloudSaveGuard.confirm(checkpointProgress);
    clearUnconfirmedExit(savedDevice,keys);
    if(savedDevice.getItem(keys.saveKey)===raw)await clearCardMutationIntent(keys);
    else cardCommitNeedsReload=true;
    $('save-status').textContent='Cloud save confirmed';
    if(earned.length)toast('Found: '+earned.join(', ')+'.');
    renderUI();
    return !cardCommitNeedsReload;
  }catch{
    if(intentDurable&&session===currentSession&&keys===currentKeys){
      cardCommitNeedsReload=true;
      $('save-status').textContent='Field cards await cloud verification · sign back in';
    }
    return false;
  }finally{
    if(fieldAwardFreeze===frozen){fieldAwardFreeze=null;cardCommitPending=false;reconcileTabVisibility();}
  }
}
async function syncCloudSave(force = false, verifiedMemorySnapshot = null, {fetchImpl,waitForCurrent}={}) {
  if (!cloudReady() || (!skillRefundReaderReady&&hasSkillRefund(state)) || (!jobCatchUpReaderReady&&hasJobCatchUp(state)) || (!skillRankV1&&needsExpandedSkillReader(state)) || (!tavernV1&&hasTavernState(state)) || (saveError&&!verifiedMemorySnapshot)) return false;
  while (cloudSyncing) {
    if (!force) return false;
    if(waitForCurrent&&!await waitForCurrent(cloudSyncing))return false;
    if(!waitForCurrent)await cloudSyncing;
  }
  if (!cloudReady() || (!skillRefundReaderReady&&hasSkillRefund(state)) || (!jobCatchUpReaderReady&&hasJobCatchUp(state)) || (!skillRankV1&&needsExpandedSkillReader(state)) || (!tavernV1&&hasTavernState(state)) || (saveError&&!verifiedMemorySnapshot)) return false;
  if (cloudCheckpointRevision === checkpointRevision) return cloudCheckpointIsCurrent();
  const sentRevision = checkpointRevision, sentProgress = checkpointProgress;
  const session = currentSession, keys = currentKeys;
  const work = (async () => {
    try {
      const raw = verifiedMemorySnapshot ?? savedDevice.getItem(keys.saveKey);
      if (!raw) return false;
      const envelope = JSON.parse(raw);
      const options=accountCardCloudOptions(keys,cardSaveCapable,cloudConflictGuard,cloudToken);
      if(!options||(!isProtectedCardSave(keys)&&hasProtectedCardProgress(envelope.state)))return false;
      if(fieldCardPilot&&pendingStagedFieldKills(envelope.state)>0)
        return syncStagedFieldAward({session,keys,envelope,options,sentRevision,verifiedMemorySnapshot});
      const ack = await cloudPutSave(getApiBase(localStorage), session.token, session.slot, envelope, fetchImpl, { codec: negotiatedSaveCodec, ...options });
      if (session !== currentSession || keys !== currentKeys || ack?.ok !== true || ack.savedAt !== envelope.savedAt) return false;
      if(cloudConflictGuard){if(!Number.isSafeInteger(ack.checkpoint)||ack.checkpoint<=0)return false;cloudToken=ack.checkpoint;cardSlotEmptyConfirmed=false;await rememberCheckpoint(keys,cloudToken);}
      cloudCheckpointRevision = sentRevision;
      cloudOnlyAckRevision = verifiedMemorySnapshot ? sentRevision : -1;
      cloudSaveGuard.confirm(sentProgress);
      if(cloudCheckpointIsCurrent())clearUnconfirmedExit(savedDevice,keys);
      $('save-status').textContent = cloudCheckpointIsCurrent()
        ? verifiedMemorySnapshot?'Cloud save confirmed · no browser copy':'Cloud save confirmed'
        : verifiedMemorySnapshot?'An earlier cloud save was confirmed · latest progress is pending':'Saved in this browser · cloud sync pending';
      return cloudCheckpointIsCurrent();
    } catch (error) {
      if (session === currentSession && keys === currentKeys) {
        if(error?.status===409||error?.status===428||(isProtectedCardSave(keys)&&error?.status===404)){
          cloudConflict=true;
          $('save-status').textContent=verifiedMemorySnapshot?'Cloud sync paused · download backup':'Saved locally · cloud sync paused';
          toast('Cloud sync paused. Download a backup from Settings before reloading.');
        } else $('save-status').textContent=verifiedMemorySnapshot?'Cloud save not confirmed · download backup':'Saved in this browser · cloud sync pending';
      }
      return false;
    }
  })();
  cloudSyncing = work;
  try { return await work; }
  finally { if (cloudSyncing === work) cloudSyncing = null; }
}
// A validated in-memory snapshot is only created for the existing periodic
// account save or an explicit exit. It is never uploaded for every action.
function prepareMemoryCloudSnapshot() {
  try {
    const raw=encodeSave(towerSaveProjection(state),tabAway.checkpoint??Date.now());
    if(raw.length>MAX_SAVE_CHARACTERS)return {reason:'snapshot-too-large'};
    decodeSave(raw);
    checkpointRevision++;
    checkpointProgress=cloudSaveGuard.revision;
    return {raw,revision:checkpointRevision,progress:checkpointProgress};
  } catch { return {reason:'snapshot-invalid'}; }
}
function durableOnDevice() {
  return !saveError || (overflowRevision===checkpointRevision&&checkpointProgress===cloudSaveGuard.revision);
}
function storeOverflowSnapshot(snapshot) {
  if(!snapshot?.raw||!writable)return Promise.resolve(false);
  const key=currentKeys.saveKey, session=currentSession;
  const work=(async()=>{
    try {
      await overflowSaves.put(key,snapshot.raw,{held:hasCloudProgress()});
      if(key!==currentKeys.saveKey||session!==currentSession||checkpointRevision!==snapshot.revision)return false;
      overflowRevision=snapshot.revision;
      if(cloudCheckpointIsCurrent()){
        clearUnconfirmedExit(savedDevice,currentKeys);
        $('save-status').textContent='Cloud save confirmed';
      }else if(durableOnDevice())$('save-status').textContent='Saved on this device · cloud not confirmed';
      return durableOnDevice();
    }catch{return false;}
  })();
  overflowWriting=work;
  void work.finally(()=>{if(overflowWriting===work)overflowWriting=null;});
  return work;
}
function scheduledSave() {
  if(persist()){void syncCloudSave();return;}
  if(overflowWriting||cloudSyncing||exitSyncAttempt)return;
  const snapshot=prepareMemoryCloudSnapshot();
  if(!snapshot.raw)return;
  if(localSaveFailure==='local-full')void storeOverflowSnapshot(snapshot);
  if(cloudReady())void syncCloudSave(false,snapshot.raw);
}
function updateSaveCountdown(now) {
  const el = $('save-countdown');
  if (!el || !ready) return;
  const remaining = Math.max(0, Math.ceil((AUTOSAVE_INTERVAL_MS - (now - lastSave)) / 1000));
  const text = `next ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  // Write only when the displayed second changes — a per-frame DOM write
  // costs style/layout work in the render loop.
  if (el.textContent !== text) el.textContent = text;
}
function atlasResults() {
  const range = atlasLevel === '' ? null : ATLAS_LEVELS[Number(atlasLevel)];
  const query = atlasQuery.trim().toLowerCase();
  const regions = filterAtlas(range, atlasPlayable).map(region => ({ ...region,
    destinations: region.destinations.filter(map => !query || `${map.name} ${map.note} ${atlasRouteSearchText(map.id)} ${MAPS[map.id]?.roCode || ''} ${(MAPS[map.id]?.species || []).map(id => MONSTERS[id]?.name || '').join(' ')}`.toLowerCase().includes(query)),
  })).filter(region => region.destinations.length);
  const count = regions.reduce((total, region) => total + region.destinations.length, 0);
  $('atlas-browse').hidden = Boolean(query);
  $('atlas-route-rail').hidden = Boolean(query) || !regions.length;
  $('atlas-results-count').textContent = count + (count === 1 ? ' destination' : ' destinations');
  const selectedRegion = regions.find(r => r.id === atlasRegion) || regions[0];
  if (selectedRegion) atlasRegion = selectedRegion.id;
  html('atlas-browse', regions.map(r => {
    const routeNo = ATLAS_REGIONS.findIndex(region => region.id === r.id) + 1;
    const low = Math.min(...r.destinations.map(map => map.min)), high = Math.max(...r.destinations.map(map => map.max));
    return `<button type="button" class="atlas-region-chip" data-atlas-region="${esc(r.id)}" aria-pressed="${r.id === atlasRegion}" style="--region-ink:${r.color}"><span class="journal-route-no" aria-hidden="true">${String(routeNo).padStart(2,'0')}</span><span class="journal-route-label"><strong>${esc(r.name)}</strong><small>Lv. ${low}–${high} · ${r.destinations.length} ${r.destinations.length===1 ? 'field' : 'fields'}</small></span><span aria-hidden="true" class="journal-route-chevron">›</span></button>`;
  }).join(''));
  html('atlas-results', selectedRegion ? (query ? regions : [selectedRegion]).map(selectedRegion => `
    <section class="atlas-region" style="--region-ink:${selectedRegion.color}" aria-labelledby="atlas-${selectedRegion.id}">
      <header class="journal-region-heading"><div><span class="journal-eyebrow">REGION DOSSIER</span><h3 id="atlas-${selectedRegion.id}" tabindex="-1">${esc(selectedRegion.name)}</h3></div><div class="journal-region-tools"><span class="journal-region-total">${selectedRegion.destinations.length} ${selectedRegion.destinations.length===1 ? 'destination' : 'destinations'}</span>${query ? '' : '<button type="button" class="journal-region-return" id="atlas-region-return">Change region</button>'}</div></header>
      <div class="atlas-maps">${selectedRegion.destinations.map(map => {
        const live = MAPS[map.id], current = map.id === renderer.mapId;
        const hint = atlasRouteGuide(map.id);
        const countHere = state.characters.filter(c => c.mapId === map.id).length;
        const content = `<span class="journal-field-art"><img class="atlas-field-preview" src="${mapPreview(esc(map.id))}" loading="lazy" decoding="async" alt=""></span>
          <span class="journal-field-copy"><span class="atlas-map-meta"><span>${esc(map.type)} · Lv. ${map.min}–${map.max}</span><span class="atlas-status ${live ? 'is-live' : ''}">${current ? 'Viewing' : live ? 'Open' : 'Planned'}</span></span>
          <strong class="atlas-map-title">${esc(map.name)}</strong><span class="atlas-map-note">${esc(map.note)}</span>
          ${hint ? `<span class="atlas-map-note atlas-route-specialty" data-route-specialty="${esc(map.id)}"><strong>${esc(hint.label)}:</strong> ${esc(hint.tip)}</span>` : ''}
          ${countHere ? `<span class="journal-field-party">${countHere} ${countHere===1 ? 'adventurer' : 'adventurers'} here</span>` : ''}</span>
          ${live ? `<span class="journal-field-action" aria-hidden="true"><span>${atlasFromDeployment ? 'Choose' : 'View'}</span> ↗</span>` : ''}`;
        return live ? `<button type="button" class="atlas-map ${current ? 'atlas-current' : ''}" data-atlas-destination="${esc(map.id)}" data-atlas-map="${esc(map.id)}" ${current ? 'aria-current="location"' : ''}>${content}</button>` : `<article class="atlas-map" data-atlas-destination="${esc(map.id)}">${content}</article>`;
      }).join('')}</div>
    </section>`).join('') : '<p class="atlas-empty">No destinations match. Try another search or level range.</p>');
  $('atlas-browse').onclick = event => {
    const button = event.target.closest('[data-atlas-region]');
    if (button) {
      atlasRegion=button.dataset.atlasRegion;
      atlasResults();
      const active = $('atlas-browse').querySelector('[aria-pressed="true"]');
      const heading = $('atlas-results').querySelector('h3');
      if (heading && window.matchMedia('(max-width:640px)').matches) {
        heading.focus({ preventScroll: true });
        scrollAtlasTo(heading.closest('.journal-region-heading'));
      } else {
        active?.focus({ preventScroll: true });
      }
    }
  };
  const changeRegion = $('atlas-region-return');
  if (changeRegion) changeRegion.onclick = () => {
    $('atlas-browse').querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    scrollAtlasTo($('atlas-route-rail'));
  };
}
function scrollAtlasTo(target) {
  const body = $('modal-body'), controls = body.querySelector('.atlas-controls');
  body.scrollTop += target.getBoundingClientRect().top - body.getBoundingClientRect().top - controls.offsetHeight - 8;
}
function showAtlas(fromDeployment = false) {
  atlasFromDeployment = fromDeployment;
  atlasRegion = regionForMap(fromDeployment ? deploymentDraft?.destination : renderer.mapId)?.id || ATLAS_REGIONS[0].id;
  atlasQuery = ''; atlasLevel = ''; atlasPlayable = false;
  const live = Object.keys(MAPS).length;
  const routeId = fromDeployment && MAPS[deploymentDraft?.destination] ? deploymentDraft.destination : renderer.mapId;
  const route = MAPS[routeId], region = regionForMap(routeId);
  showModal('World atlas', `<section class="journal-atlas-hero" aria-label="Current route">
      <div class="journal-atlas-hero-copy"><span class="journal-eyebrow">${fromDeployment ? 'PROPOSED DEPLOYMENT' : 'CURRENT FIELD'} · ${esc(region?.name || 'World Atlas')}</span>
      <h3>${esc(route.name)}</h3><p>${fromDeployment ? 'Choose a destination for this expedition.' : 'Browse a region and inspect a field. Viewing does not move your party.'}</p></div>
      <img src="${mapPreview(routeId)}" alt="" decoding="async"><div class="journal-atlas-stamp" aria-label="Atlas coverage"><strong>${live}</strong><span>OPEN FIELDS</span></div>
    </section>
    <div class="atlas-controls">
      <label class="atlas-search">Search <input id="atlas-search" type="search" placeholder="Map, monster or farming goal" autocomplete="off"></label>
      <label>Recommended level <select id="atlas-level"><option value="">All levels</option>${ATLAS_LEVELS.map(([min, max], index) => `<option value="${index}">Lv. ${min}–${max}</option>`).join('')}</select></label>
      <label class="atlas-available"><input type="checkbox" id="atlas-playable"> Playable only</label>
      <span id="atlas-results-count" role="status"></span>
    </div>
    ${fromDeployment ? '<button type="button" class="atlas-back" data-atlas-back>← Back to deployment</button>' : ''}
    <div class="atlas-layout"><aside id="atlas-route-rail" class="journal-route-rail"><div class="journal-rail-head"><span class="journal-eyebrow">ROUTE INDEX</span><small>${ATLAS_REGIONS.length} regions</small></div><nav id="atlas-browse" class="atlas-region-chips" aria-label="Map regions"></nav></aside><div id="atlas-results"></div></div>`, 'EXPEDITION PLANNER', { hub: fromDeployment ? null : 'atlas' });
  modal.classList.add('atlas-dialog','world-hub-dialog');
  modal.scrollTop=0; $('modal-body').scrollTop=0;
  $('atlas-search').oninput = event => { atlasQuery = event.target.value; atlasResults(); };
  $('atlas-level').onchange = event => { atlasLevel = event.target.value; atlasResults(); };
  $('atlas-playable').onchange = event => { atlasPlayable = event.target.checked; atlasResults(); };
  atlasResults();
}
function syncAmbientMap(id) {
  if (!id || typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--ambient-map-art', `url("${mapPreview(id)}")`);
}
function regionForMap(mapId) {
  return ATLAS_REGIONS.find(region => region.destinations.some(destination => destination.id === mapId)) || null;
}
function positionMapDestinations() {
  const panel = $('map-destinations');
  if (!panel || panel.hidden || !activeMapRegion) return;
  const trigger = $('map-list').querySelector(`[data-map-region="${activeMapRegion}"]`);
  const sidebar = $('expedition-sidebar').getBoundingClientRect();
  if (!trigger) return;
  const triggerRect = trigger.getBoundingClientRect();
  const dock = document.querySelector('.bottom-dock')?.getBoundingClientRect();
  const bottomLimit = Math.min(window.innerHeight - 12, dock?.top > 0 ? dock.top - 8 : window.innerHeight - 12);
  let left, top, width, maxHeight;
  if (window.matchMedia('(max-width: 920px)').matches) {
    left = 8;
    width = Math.max(0, window.innerWidth - 16);
    top = Math.max(8, Math.min(sidebar.bottom + 8, bottomLimit - 180));
    maxHeight = Math.max(180, Math.min(600, bottomLimit - top));
  } else {
    const railWidth = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rail-w')) || 0;
    left = Math.round(sidebar.right + 8);
    const right = window.innerWidth - railWidth - 8;
    width = Math.min(450, Math.max(260, right - left));
    top = Math.max(8, Math.min(triggerRect.top, bottomLimit - 360));
    maxHeight = Math.max(180, Math.min(600, bottomLimit - top));
  }
  panel.style.left = `${left}px`;
  panel.style.top = `${top}px`;
  panel.style.width = `${width}px`;
  panel.style.height = `${Math.min(440, maxHeight)}px`;
  panel.style.maxHeight = `${maxHeight}px`;
}
window.addEventListener('resize', positionMapDestinations);
$('expedition-sidebar').addEventListener('scroll', positionMapDestinations, true);
// Keep an open regional popover stable across simulation UI refreshes.
let navSignature = '', navRegionSignature = '', navStates = new Map();
// Map-level danger. A field MVP is only a threat to a party that is on its map
// without having engaged it: an unengaged MVP is deliberately harmless, so the
// warning is about the risk of being caught near it, not about being attacked.
// The panel shows this before a party is sent, and the field banner repeats it
// while they are standing there.
function fieldMvpDanger(mapId) {
  const enc = fieldMvpForMap(mapId);
  if (!enc) return null;
  const field = state.maps[mapId];
  const mvp = field?.monsters?.find(monster => monster.isFieldMvp);
  if (!mvp) return { enc, present: false, engaged: false, level: MONSTERS[enc.kind]?.level ?? null,
    phase: 'absent', defeated: false };
  const engaged = Boolean(mvp.mvpParticipants?.length);
  const defeated = mvp.hp <= 0;
  const phase = defeated ? 'cooldown' : engaged ? 'engaged' : 'roaming';
  return { enc, present: true, engaged, defeated, phase, mvp,
    level: MONSTERS[enc.kind]?.level ?? null,
    hp: Math.max(0, Math.round(mvp.hp)), maxHp: mvp.hp > 0 ? mvp.hp : null,
    respawn: defeated ? Math.ceil(mvp.respawn || 0) : 0 };
}

// Relative threat of an MVP to the party selected for the move. Advisory: it is
// deliberately a hint, not a lock, because an under-levelled party may still
// want to try, and a high-level one may want to farm the field around it.
function fieldMvpThreatFor(danger, party) {
  if (!danger?.present || danger.defeated || !party.length) return 'none';
  const gap = danger.level - Math.max(...party.map(c => c.level));
  if (gap >= 25) return 'severe';
  if (gap >= 8) return 'risky';
  return 'even';
}

function navStatusFor(map, mapId) {
  const count = state.characters.filter(character => character.mapId === map.id).length;
  return count ? `${count} active` : map.id === mapId ? 'Here now' : map.boss ? 'Party encounter' : 'Ready to explore';
}
function navMapMarkup(map, region, mapId) {
  const current = map.id === mapId;
  const status = navStatusFor(map, mapId);
  const kind = map.boss ? 'BOSS' : String(map.tier).startsWith('DUNGEON') ? 'DUNGEON' : 'FIELD';
  const atlasEntry = region.destinations.find(destination => destination.id === map.id);
  const levels = (map.levels || (atlasEntry && [atlasEntry.min, atlasEntry.max]))?.join('–') || '?';
  const mobs = [...new Set(map.species || [map.monster])].map(id => MONSTERS[id]).filter(Boolean)
    .map(mob => `${mob.name}${mob.level ? ` Lv. ${mob.level}` : ''}`).join(' · ');
  navStates.set(map.id, `${current}|${status}`);
  // Only a spawned encounter can be a danger: a registered placement that has
  // not spawned is nothing to avoid, and saying otherwise would misreport the
  // default-closed spawn gate.
  const danger = fieldMvpDanger(map.id);
  const present = danger?.present ? danger : null;
  const party = state.characters.filter(c => !c.mapId && c.status !== 'down');
  const threat = fieldMvpThreatFor(present, party);
  // The chip says what is actually there: a roaming boss that must be avoided,
  // a fight already joined, or a corpse on a timer that cannot be farmed again.
  const dangerChip = !present ? '' : present.defeated
    ? `<span class="map-destination-danger is-cooldown" title="${esc(danger.enc.name)} was defeated here and returns in ${number(danger.respawn)}s">MVP down · ${number(danger.respawn)}s</span>`
    : danger.engaged
      ? `<span class="map-destination-danger is-engaged" title="${esc(danger.enc.name)} has been engaged by your party">MVP engaged</span>`
      : `<span class="map-destination-danger is-${threat}" title="${esc(danger.enc.name)} Lv. ${number(danger.level)} roams this field. It will not attack until you engage it.">MVP Lv. ${number(danger.level)}${threat === 'severe' ? ' · avoid' : threat === 'risky' ? ' · risky' : ''}</span>`;
  return `<button type="button" class="map-destination ${current ? 'is-current' : ''} ${danger && !danger.defeated ? `has-mvp has-mvp-${threat}` : ''}" data-map="${esc(map.id)}" ${current ? 'aria-current="location"' : ''} style="--region-ink:${region.color}" title="${esc(map.name)} · Lv. ${esc(levels)}">
        <img class="map-destination-creature" src="${esc(sprites.monsterPortrait(map.monster))}" alt="" loading="lazy" decoding="async">
        <span class="map-destination-copy"><span class="map-destination-name">${esc(map.name)}</span><span class="map-destination-meta">${kind} · Recommended Lv. ${esc(levels)}</span><span class="map-destination-mobs">${esc(mobs)}</span></span>
        <span class="map-destination-status">${dangerChip}${esc(status)}</span><span class="map-destination-arrow" aria-hidden="true">${current ? '●' : '↗'}</span>
      </button>`;
}
function patchMapDestinationLabels(destinations, mapId) {
  const panel = $('map-destinations');
  for (const button of panel.querySelectorAll('[data-map]')) {
    const map = MAPS[button.dataset.map];
    if (!map) continue;
    const current = map.id === mapId;
    const status = navStatusFor(map, mapId);
    const stateKey = `${current}|${status}`;
    if (navStates.get(map.id) === stateKey) continue;
    navStates.set(map.id, stateKey);
    button.classList.toggle('is-current', current);
    if (current) button.setAttribute('aria-current', 'location'); else button.removeAttribute('aria-current');
    const statusEl = button.querySelector('.map-destination-status');
    if (statusEl) statusEl.textContent = status;
    const arrow = button.querySelector('.map-destination-arrow');
    if (arrow) arrow.textContent = current ? '●' : '↗';
  }

}
// The field banner. This is the danger half of "visible, selectable, avoidable":
// a player standing on the map is told the encounter is there, how strong it is
// relative to the party they actually brought, and that it will not start
// anything. The roster is not the target order — an unengaged MVP cannot be
// attacked accidentally, so the copy never implies one.
function renderFieldMvpDanger(mapId) {
  const node = $('mvp-danger');
  if (!node) return;
  const danger = fieldMvpDanger(mapId);
  // Nothing spawned here means nothing to warn about, including a placement the
  // default-closed gate is deliberately holding back.
  if (!danger?.present) { if (!node.hidden) node.hidden = true; if (orderMode==='mvp-move') orderMode=null; return; }
  const here = state.characters.filter(c => c.mapId === mapId && c.hp > 0);
  const threat = fieldMvpThreatFor(danger, here);
  const pending = state.maps?.[mapId]?.telegraph;
  const cast = pending?.mvpId === danger.mvp.id ? pending : null;
  if (!cast && orderMode==='mvp-move') orderMode=null;
  const tone = cast ? 'is-severe' : danger.defeated ? 'is-cooldown' : danger.engaged ? 'is-engaged' : `is-${threat}`;
  // The wind-up is the only thing in this fight that can actually kill a party,
  // so it takes over the banner while it is live. The zone itself is drawn on the
  // field by the renderer; this is the instruction.
  const avoid = cast ? fieldMvpTelegraphHint(danger.enc, cast) : '';
  const embers = cast?.mvpFollowUp && danger.mvp.kind==='gloomUnderNight' && mvpTierProfile(danger.mvp)
    ? ' Searing Embers hit the party after the pillars.' : '';
  const title = cast ? `${fieldMvpCastName(danger.enc, cast)} · ${danger.enc.name}`
    : danger.defeated ? `${danger.enc.name} is down`
    : danger.engaged ? `${danger.enc.name} engaged` : `${danger.enc.name} roams this field`;
  const description = cast ? avoid+embers : danger.defeated ? 'Field farming is open.'
    : danger.engaged ? `Lv. ${number(danger.level)}. Your party is joined to this fight.`
    : `Lv. ${number(danger.level)}${threat === 'severe' ? ' · far above this party, avoid it' : threat === 'risky' ? ' · a risky fight' : ''}. It will not attack unless you engage it. Select the MVP to join.`;
  const indicator = cast ? '!' : danger.defeated ? '◇' : danger.engaged ? '◆' : '⚠';
  const countdownMarkup = cast || danger.defeated ? ' <span aria-hidden="true" data-mvp-countdown></span>' : '';
  const copy = `<div class="mvp-danger-copy"><strong><span class="mvp-danger-icon" aria-hidden="true">${indicator}</span> ${esc(title)}</strong><span class="mvp-danger-description">${esc(description)}${countdownMarkup}</span></div>`;
  const joined = cast && here.some(c=>danger.mvp.mvpParticipants?.includes(c.id) && c.order!=='retreat');
  const pattern = cast ? fieldMvpTelegraphShape(danger.enc,cast) : null;
  const button = joined ? pattern.shape === 'guard'
    ? '<button type="button" data-mvp-order="mvp-hold">Hold fire</button>'
    : `<button type="button" data-mvp-order="mvp-move" aria-pressed="${orderMode==='mvp-move'}">${pattern.shape==='stack'?'Stack or exit':pattern.shape==='spread'?'Spread team':'Move team'}</button>` : '';
  const markup = copy+button;
  node.className = `mvp-danger ${tone}`;
  // Only rewrite the DOM when the message actually changes, so the live region
  // does not re-announce on every simulation frame.
  if (node.dataset.signature !== markup) { node.innerHTML = markup; node.dataset.signature = markup; }
  const countdown = node.querySelector('[data-mvp-countdown]');
  const nextCountdown = cast ? `${Math.max(0, cast.remaining).toFixed(1)}s` : `Returns in ${number(danger.respawn)}s.`;
  if (countdown && countdown.textContent !== nextCountdown) countdown.textContent = nextCountdown;
  if (node.hidden) node.hidden = false;
}

function renderMapNavigation(mapId = renderer?.mapId) {
  const panel = $('map-destinations');
  const region = ATLAS_REGIONS.find(entry => entry.id === activeMapRegion);
  const regionButtons = ATLAS_REGIONS.map(entry => {
    const destinations = entry.destinations.filter(destination => Object.hasOwn(MAPS, destination.id));
    if (!destinations.length) return '';
    const current = destinations.some(destination => destination.id === mapId);
    const expanded = activeMapRegion === entry.id;
    return `<button type="button" class="map-region" data-map-region="${esc(entry.id)}" aria-controls="map-destinations" aria-expanded="${expanded}" ${current ? 'aria-current="location"' : ''} style="--region-ink:${entry.color};--region-art:url(${mapPreview(esc(entry.artwork))})" title="Browse ${esc(entry.name)}">
      <span class="map-region-swatch" aria-hidden="true"></span>
      <span class="map-region-copy"><span class="map-region-name">${esc(entry.name)}</span><span class="map-region-meta">${destinations.length} destinations</span></span>
      <span class="map-region-chevron" aria-hidden="true">›</span>
    </button>`;
  }).join('');
  const regionSignature = `${mapId}|${activeMapRegion || ''}`;
  if (navRegionSignature !== regionSignature) {
    navRegionSignature = regionSignature;
    html('map-list', regionButtons);
  }
  if (!region) {
    if (!panel.hidden) panel.hidden = true;
    panel.removeAttribute('aria-labelledby');
    if (panel.innerHTML) { html('map-destinations', ''); navSignature = ''; }
    return;
  }
  const destinations = region.destinations.map(destination => MAPS[destination.id]).filter(Boolean);
  const signature = `${region.id}|${destinations.map(map => map.id).join(',')}|${mapId}`;
  if (signature === navSignature && panel.querySelector('.map-destination-list')) {
    patchMapDestinationLabels(destinations, mapId); return;
  }
  navSignature = signature;
  panel.hidden = false;
  panel.setAttribute('aria-label', `${region.name} destinations`);
  panel.setAttribute('aria-labelledby', `map-region-heading-${region.id}`);
  html('map-destinations', `<section class="map-destinations-content" aria-labelledby="map-region-heading-${region.id}">
    <header class="map-popover-header"><div class="map-destinations-heading"><span class="eyebrow">EXPLORE · ${destinations.length} MAPS</span><h3 id="map-region-heading-${region.id}">${esc(region.name)}</h3></div>
      <button type="button" class="map-region-close" data-close-map-region aria-label="Close ${esc(region.name)} destinations">×</button></header>
    <div class="map-destination-list is-branching" data-order="${destinations.map(map => map.id).join(',')}" aria-label="${esc(region.name)} destinations">${destinations.map(map => navMapMarkup(map, region, mapId)).join('')}</div>
  </section>`);
  positionMapDestinations();
}

function toggleMapRegion(regionId) {
  if (!ATLAS_REGIONS.some(region => region.id === regionId)) return;
  if (activeMapRegion === regionId) {
    activeMapRegion = null; mapRegionOpener = null;
    renderUI();
    $('map-list').querySelector(`[data-map-region="${regionId}"]`)?.focus({ preventScroll: true });
    return;
  }
  mapRegionOpener = document.activeElement;
  activeMapRegion = regionId;
  navSignature = '';
  renderUI();
  $('map-destinations').querySelector('[data-map]')?.focus({ preventScroll: true });
}
function closeMapRegion({ focus = false } = {}) {
  const regionId = activeMapRegion, opener = mapRegionOpener;
  if (!regionId) return;
  activeMapRegion = null; mapRegionOpener = null; navSignature = '';
  renderUI();
  if (focus) (opener?.isConnected ? opener : $('map-list').querySelector(`[data-map-region="${regionId}"]`))?.focus({ preventScroll: true });
}
function openWorldGate() {
  const region = regionForMap(renderer?.mapId);
  if (!region) return;
  renderer.activateWorldGate();
  mapRegionOpener = document.activeElement;
  activeMapRegion = region.id;
  navSignature = '';
  renderUI();
  $('map-destinations').querySelector('[data-map]')?.focus({ preventScroll: true });
  toast('The World Gate is open. Choose a destination.');
}
let towerArtDeadline=0;
function setMapTransition(id) {
  mapTransition = id;
  towerArtDeadline=id&&MAPS[id]?.towerInstance?performance.now()+2200:0;
  const cover = $('map-transition');
  const route = $('map-transition-route');
  if (id && !route.firstElementChild) route.innerHTML = poringRouteMarkup();
  $('map-transition-text').textContent = id ? `Loading ${MAPS[id].name}…` : '';
  setLoadingProgress(cover, id ? 50 : 100);
  cover.hidden = !id;
  document.body.classList.toggle('map-switching', Boolean(id));
}
function switchMap(id,{refresh=true}={}) {
  if (!Object.hasOwn(MAPS, id)) return;
  if(towerPilotLive&&id!==towerPilotLive.mapId){toast('Leave the Tower before changing maps.');return;}
  if(towerLive && id!==towerLive.fight.mapId)finishLiveTower(false);
  tavern?.close({ restoreFocus: false });
  if (renderer.mapId !== id) {
    manualHotbar.cancel();
    selectedMonster = null;
    pointer = null; minimapGesture = null; previewPointer = null; hovered = null;
    setMapTransition(id);
  }
  closeAutoBattle();
  activeMapRegion = null; mapRegionOpener = null; navSignature = '';
  renderer.mapId = id; syncAmbientMap(id); renderer.fit(); orderMode = null;
  if(refresh)renderUI();
}
function selectedCharacters() { return state.characters.filter(c => selected.has(c.id)); }
function setSelection(id, multiple = false) {
  closeAutoBattle();
  if (!multiple) selected = new Set([id]); else if (selected.has(id)) selected.delete(id); else selected.add(id);
  inspectorKey = ''; renderUI(); renderWorkspace();
}
function renderBagCapacity() {
  const reason=bagPickupLimitReason(state);
  let notice=$('bag-capacity-notice');
  if(!reason){notice?.remove();return;}
  if(notice)return;
  notice=document.createElement('section');
  notice.id='bag-capacity-notice';notice.className='bag-capacity-notice';
  const info=document.createElement('span');info.setAttribute('role','status');
  info.textContent='Equipment storage full. Farming continues, but new equipment won’t be picked up.';
  const link=document.createElement('button');link.type='button';link.textContent='Trade-in desk';
  link.onclick=()=>{merchantMode='sell';shop();};
  notice.append(info,link);
  $('battlefield').parentElement.append(notice);
}
// A refresh between roster clicks must not replace the clicked portrait or label.
const activeBuffHud = mountActiveBuffHud($('active-buff-hud'), {skillIcon, provisionIcon});
function fieldBuffIcons(c){
  const buffs=activeFieldBuffs(c,state.time).map(({id,kind,remaining,shieldHits})=>{
    const seconds=Math.ceil(remaining), time=seconds>=60?`${Math.floor(seconds/60)}m ${seconds%60}s`:`${seconds}s`;
    if(kind==='generic') return {label:`Attack boost · ${time} left`,icon:'ATK'};
    const definition=kind==='supply'?SUPPLY_CATALOG[id]:SKILLS[id];
    const shield=shieldHits===undefined?'':` shield · Up to ${shieldHits} hit${shieldHits===1?'':'s'} left ·`;
    return {label:`${definition.name}${shield||' ·'} ${time} left`,icon:kind==='supply'?provisionIcon(definition):skillIcon(id)};
  });
  if(!buffs.length)return '';
  const shown=buffs.slice(0,4), rest=buffs.slice(4);
  return `<span class="field-buff-strip" id="field-buffs-${c.id}" role="img" aria-label="${esc('Active buffs: '+buffs.map(x=>x.label).join(', '))}">${shown.map(({label,icon})=>`<span class="field-buff-icon" title="${esc(label)}" aria-hidden="true">${icon}</span>`).join('')}
    ${rest.length?`<span class="field-buff-extra" title="${esc(rest.map(x=>x.label).join(' • '))}" aria-hidden="true">+${rest.length}</span>`:''}</span>`;
}
function syncRosterNode(current, next) {
  if (current.nodeName !== next.nodeName) { current.replaceWith(next.cloneNode(true)); return; }
  if (next.nodeType === Node.TEXT_NODE) {
    if (current.data !== next.data) current.data = next.data;
    return;
  }
  if (next.nodeType !== Node.ELEMENT_NODE) return;
  for (const name of current.getAttributeNames()) if (!next.hasAttribute(name)) current.removeAttribute(name);
  for (const {name,value} of next.attributes) if (current.getAttribute(name) !== value) current.setAttribute(name,value);
  const children=[...current.childNodes], desired=[...next.childNodes];
  for (let i=0;i<desired.length;i++) {
    if (children[i]) syncRosterNode(children[i],desired[i]);
    else current.append(desired[i].cloneNode(true));
  }
  for (let i=desired.length;i<children.length;i++) children[i].remove();
}
function followRosterAdventurer(c) {
  selected = new Set([c.id]);
  closeAutoBattle();
  if (c.mapId) {
    const switching = renderer.mapId !== c.mapId;
    if (switching) switchMap(c.mapId);
    renderer.followId = c.id;
    if (!switching) renderUI();
  } else {
    renderUI();
    toast(c.name + ' is in town.');
  }
  renderWorkspace();
}
function eligibleForJobNotice(c) {
  return c.jobLevel >= promotionLevel(c.job) && c.level >= promotionRequirement(c.job).baseLevel && jobChoices(c.job).length > 0;
}
function renderUI() {
  renderChat();
  if (!state || !renderer) return;
  renderBagCapacity();
  syncOrdersSupplyTools();
  if (!$('auto-popover').hidden) syncAutoBattleControls();
  const mapId=renderer.mapId,map=MAPS[mapId],view=combatView(),units=view.characters.filter(c=>selected.has(c.id));
  const contracts = state.bounties || [];
  const ready = contracts.filter(c => c.kills >= bountyGoal(c)).length;
  $('bounty-button').textContent = !contracts.length ? 'Bounties' : ready ? `Claim ${ready} contract${ready > 1 ? 's' : ''}` : `Contracts · ${contracts.length}/${MAX_CONTRACTS}`;
  if (modal.open && $('bounty-board')) bountyBoard({ refresh: true });
  renderFieldConsole(units.length === 1 ? units[0] : null);
  manualHotbar.render();
  $('location-count').textContent = Object.keys(MAPS).length + ' locations';
  const tavernAvailable=canEnterTavern();
  $('tavern-button').hidden=!tavernAvailable;
  for(const shortcut of $('field-hud-nav').querySelectorAll('[data-action="open-tavern"]'))shortcut.hidden=!tavernAvailable;
  if (modal.open && $('monitor-content')) updateMonitor();
  if (modal.open && $('character-vitals')) updateCharacterVitals();
  $('zeny').textContent = number(state.inventory.zeny);
  $('map-name').textContent = map.name; $('map-subtitle').textContent = map.subtitle; $('map-tier').textContent = map.tier;
  activeBuffHud.render(!workspaceOpen&&!modal.open&&!tavern?.open&&$('auto-popover').hidden ? manualActor() : null, state.time);
  renderMapNavigation(mapId);
  const field=view.maps[mapId],present=view.characters.filter(c=>c.mapId===mapId).length;
  $('map-population').textContent=`${present} adventurer${present===1?'':'s'} · ${field?.monsters.filter(m=>m.hp>0).length??0} enemies in the field`;
  renderFieldMvpDanger(mapId);
  if (!selectedMonsterDetails(selectedMonster, mapId, field)) selectedMonster = null;
  const target=displayedMonsterSelection(selectedMonster,mapId,field,view.characters,selected);
  const selectedMob=selectedMonsterDetails(target,mapId,field);
  const mobHud = $('selected-monster-status');
  mobHud.hidden = !selectedMob || Boolean(soloActive?.mapId === mapId);
  mobHud.classList.toggle('has-boss-overlay',Boolean(MAPS[mapId].boss && state.characters.some(c=>c.mapId===mapId)));
  if (selectedMob) {
    const mob=selectedMob.mob, key=[mapId,mob.kind,mob.isElite,mob.isMiniBoss,mob.isFieldMvp,armoryAdmitted(),unlocksForgeGear(),tracksStagedFieldCards()].join(':');
    if(mobHud.dataset.mobKey!==key){
      mobHud.dataset.mobKey=key;
      mobHud.querySelector('[data-monster-portrait]').src=sprites.mapIntelPortrait(mob.kind);
      mobHud.querySelector('[data-monster-drops]').innerHTML=monsterDropMarkup(mapId,field,mob,{armory:armoryAdmitted(),forgeGear:unlocksForgeGear(),fieldCards:tracksStagedFieldCards()});
    }
    mobHud.querySelector('[data-monster-name]').textContent = selectedMob.label;
    mobHud.querySelector('[data-monster-health]').textContent = `${number(Math.ceil(selectedMob.hp))} / ${number(selectedMob.maxHp)} HP · ${selectedMob.element} · Weak: ${selectedMob.weaknesses.join(', ') || 'none'}`;
    const meter = mobHud.querySelector('progress');
    meter.value = selectedMob.percent;
    meter.setAttribute('aria-label', `${selectedMob.label} health`);
  }
  const towerCameraLocked=renderer.fixedTowerCamera;
  $('zoom-label').textContent = towerCameraLocked?'Locked view':Math.round(renderer.camera.zoom * 100) + '%';
  $('zoom-in').disabled=$('zoom-out').disabled=towerCameraLocked;
  // The minimap description doubles as the accessible live view of the camera.
  const cam = renderer.world(renderer.width / 2, renderer.height / 2);
  const here = view.characters.filter(c => c.mapId === mapId).map(c => `${c.name} ${Math.round(c.x)},${Math.round(c.y)}`).join(' · ');
  $('minimap').setAttribute('aria-label', `Minimap of ${map.name}. Camera centred at ${Math.round(cam.x)}, ${Math.round(cam.y)}. ${here || 'No adventurers on this field.'} Click to move the view.`);
  $('first-expedition').hidden = coachDismissed || mapId !== 'meadow' || state.characters.some(c => c.kills || c.mapId) || state.time > 180;
  $('selection-title').textContent = units.length === 1 ? units[0].name : `${units.length} adventurers selected`;
  $('selection-description').textContent = units.length === 1 ? 'Individual field orders' : units.length ? 'Group field orders' : 'Select an adventurer in your roster';
  $('order-hint').hidden = !orderMode;
  const activeOrders = units.map(c => c.order);
  const pressed = { move: orderMode === 'move', rally: orderMode === 'rally', hold: !!units.length && activeOrders.every(v => v === 'hold'),
    resume: !!units.length && activeOrders.every(v => v === 'farm'), retreat: !!units.length && activeOrders.every(v => v === 'retreat') };
  for (const [action, value] of Object.entries(pressed)) document.querySelector(`[data-action="${action}"]`)?.setAttribute('aria-pressed', String(value));
  const autoButton = $('auto-battle');
  if (autoButton) autoButton.dataset.active = String(!!units.length && units.every(c => c.autoBattle?.enabled !== false));
  $('hunt-tools').hidden = orderMode !== 'rally';
  $('order-instruction').textContent = orderMode === 'rally' ? 'Tap the centre of your hunting area · Esc to cancel' : 'Choose a destination · Esc to cancel';
  $('battlefield').style.cursor = manualFieldMode()&&manualActor()&&manualFieldCursorReady()&&!orderMode?'none':orderMode || manualHotbar.currentAim() ? 'crosshair' : hovered ? 'pointer' : 'grab';
  $('roster-count').textContent = `${state.characters.length} / 5`;
  const focusedPartyMember = document.activeElement?.matches('.party-member') ? document.activeElement.dataset.character : null;
  html('party-overview', partyCards());
  if (focusedPartyMember) $('party-overview').querySelector(`[data-character="${focusedPartyMember}"]`)?.focus({ preventScroll: true });
  renderExpeditionGoals();
  const eligible = state.characters.filter(eligibleForJobNotice);
  $('job-notice').hidden = eligible.length === 0;
  $('job-names').textContent = eligible.map(c => c.name).join(', ');
  const cards = view.characters.map(c => {
    const st = stats(c), mapName = c.mapId ? MAPS[c.mapId].name : 'Town';
    const expPct = Math.max(0, Math.min(100, c.exp / baseNeed(c.level) * 100));
    const towerMember=Boolean(MAPS[c.mapId]?.towerInstance);
    const atCamp=!c.mapId&&c.hp<=0;
    const revive = towerMember?null:atCamp?{camp:true}:fieldReviveStatus(state,c);
    const seconds = revive?.autoSeconds ?? 0;
    const countdown = `Auto-revive in ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
    const buffIcons=fieldBuffIcons(c);
    const spPotions=carriedCount(c,'sp');
    const canPromptSpRestock=!soloActive&&!towerPilotLive&&spPotions===0&&lowFieldSp(c,st.sp);
    return `<div class="roster-row" data-roster-row="${c.id}"><button class="character-card ${selected.has(c.id) ? 'selected' : ''} ${c.status === 'down' ? 'defeated' : c.hp / st.hp <= 0.3 ? 'low-health' : ''}" data-character="${c.id}" aria-pressed="${selected.has(c.id)}" aria-label="${esc(c.name)}, ${JOBS[c.job].name}, level ${c.level}, ${mapName}" ${buffIcons?`aria-describedby="field-buffs-${c.id}"`:''}><div class="portrait"><img src="${sprites.portrait(c)}" alt="" draggable="false"></div><div><div class="character-name">${esc(c.name)}<span>Lv. ${c.level}</span></div><div class="character-job">${JOBS[c.job].name} · Job ${c.jobLevel}${c.partyId ? ' · Linked' : ''}</div><div class="hp-track" title="HP ${formatHp(c.hp)} / ${formatHp(st.hp)}"><i style="width:${Math.max(0, Math.min(100, c.hp / st.hp * 100))}%"></i></div><div class="exp-track" title="Base EXP ${number(c.exp)} / ${baseNeed(c.level)}"><i style="width:${expPct}%"></i></div><div class="character-location"><span>${mapName}</span><span class="status ${c.status === 'down' ? 'status-danger' : c.hp / st.hp <= 0.3 ? 'status-warning' : ''}">${c.status === 'camp' ? 'Resting' : c.status === 'down' ? 'Defeated' : c.status[0].toUpperCase() + c.status.slice(1)}</span></div>${buffIcons}</div></button><button type="button" class="card-sheet-trigger" data-open-sheet="${c.id}" aria-label="Open ${esc(c.name)} character sheet" title="Open character sheet"${c.hp <= 0 ? ' hidden' : ''}>Sheet</button><button type="button" class="hud-sp-warning" data-roster-restock="${c.id}" aria-label="Low SP on ${esc(c.name)}: open potion restock" title="Current SP ${Math.floor(c.sp)}/${st.sp} · No SP potions carried"${canPromptSpRestock?'':' hidden'}>Low SP</button><div class="roster-recovery"${revive ? '' : ' hidden'}><button type="button" data-roster-revive="${c.id}" aria-label="Revive ${esc(c.name)} now" title="${revive?.camp?'Recover at camp':'Revive at the map entrance'}"${revive?.manualSeconds ? ' disabled' : ''}>${revive?.camp?'Recover at camp':'Revive now'}</button><small data-roster-revive-timer>${revive?.manualSeconds ? `MVP cooldown ${revive.manualSeconds}s · ` : ''}${revive?.camp?'Ready to recover':countdown}</small></div></div>`;
  }).join('');
  // Keep the portrait, button and labels stable through HP/EXP updates.
  if (!pointer?.down) {
    const template = document.createElement('template'); template.innerHTML = cards;
    for (const desiredRow of [...template.content.children]) {
      const charId = desiredRow.dataset.rosterRow;
      const desired = desiredRow.querySelector('[data-character]');
      const existingRow = $('roster').querySelector(`[data-roster-row="${charId}"]`);
      if (!existingRow) $('roster').append(desiredRow);
      else {
        const existing = existingRow.querySelector('[data-character]');
        if (existing && desired) syncRosterNode(existing,desired);
        const recovery = existingRow.querySelector('.roster-recovery'), desiredRecovery = desiredRow.querySelector('.roster-recovery');
        if (recovery && desiredRecovery) {
          const reviveButton = recovery.querySelector('[data-roster-revive]');
          const focusedRevive = document.activeElement === reviveButton;
          recovery.hidden = desiredRecovery.hidden;
          const desiredRevive=desiredRecovery.querySelector('[data-roster-revive]');
          reviveButton.disabled=desiredRevive.disabled;
          reviveButton.title=desiredRevive.title;
          if(reviveButton.textContent!==desiredRevive.textContent)reviveButton.textContent=desiredRevive.textContent;
          reviveButton.setAttribute('aria-label',desiredRecovery.querySelector('[data-roster-revive]').getAttribute('aria-label'));
          const timer = recovery.querySelector('[data-roster-revive-timer]');
          const timeText = desiredRecovery.querySelector('[data-roster-revive-timer]').textContent;
          if (timer.textContent !== timeText) timer.textContent = timeText;
          if (focusedRevive && (recovery.hidden || reviveButton.disabled)) existing?.focus({preventScroll:true});
        }
        for (const selector of ['[data-open-sheet]','[data-roster-restock]']) {
          const button = existingRow.querySelector(selector), desiredButton = desiredRow.querySelector(selector);
          if (!button || !desiredButton) continue;
          if(desiredButton.hidden&&document.activeElement===button)existing?.focus({preventScroll:true});
          button.hidden = desiredButton.hidden;
          button.setAttribute('aria-label', desiredButton.getAttribute('aria-label'));
          button.title = desiredButton.title;
        }
      }
    }
    for (const row of $('roster').querySelectorAll('[data-roster-row]')) if (!state.characters.some(c => c.id === row.dataset.rosterRow)) row.remove();
  }
  const limit = rosterLimit(state), unlocked = state.characters.length < limit;
  $('recruit-label').textContent = unlocked ? 'Recruit a new Novice' : state.characters.length === 5 ? 'Your roster is complete' : 'Unlock your next adventurer';
  renderInspector(units);
  html('party-monitor', partyMonitor(units));
  renderCommandDeck();
  if (workspaceOpen && workspacePage === 'overview') renderWorkspace();
  html('journal', state.journal.slice(0, 12).map(e => `<div class="journal-entry"><time>${Math.floor(e.time / 60).toString().padStart(2, '0')}:${Math.floor(e.time % 60).toString().padStart(2, '0')}</time><span>${esc(e.message)}</span></div>`).join(''));
  const encounter = field, bossKind = MAPS[mapId].monster;
  const boss = MAPS[mapId].boss && encounter.monsters.find(m => m.kind === bossKind);
  $('boss-status').hidden = soloActive?.mapId===mapId || !boss || !state.characters.some(c => c.mapId === mapId);
  const seals = mapId==='thanatos-tower'&&boss?.hp>0 ? thanatosSoulSealStatus(state) : null;
  const sealHelp = seals?.phase==='shielded' ? `<p><strong>Soul Shield · ${Math.min(seals.occupied,seals.required)}/${seals.required} seals</strong><br>Hold four of the five seals for four seconds${seals.hold>0?' · '+seals.hold.toFixed(1)+' / 4.0s':''}</p><button type="button" data-thanatos-assign>Assign Soul Seals</button>`:'';
  if (!$('boss-status').hidden) html('boss-status', `<div class="boss-name">${boss.hp > 0 ? MONSTERS[bossKind].name : 'Expedition cleared'}</div><div class="progress"><i style="width:${Math.max(0,boss.hp) / monsterMaxHp(boss) * 100}%"></i></div><p>${encounter.telegraph ? esc(castWarning(encounter.telegraph)) : boss.hp > 0 ? `${number(boss.hp)} / ${number(monsterMaxHp(boss))} HP · Real-time encounter` : `Returns in ${duration(Math.ceil(encounter.bossRespawnRemaining || 0))} of active play. Rewards were added to storage.`}</p>${sealHelp}`);
}
function castWarning(cast,mapId=renderer.mapId,includeFollowup=true) {
  if(cast.cleaveTarget){
    const target=state.characters.find(c=>c.id===cast.cleaveTarget);
    return (mapId==='biolabs-3f'?'Assassin’s Mark':'Soul Cleave')+' · '+(target?.name||'marked adventurer')+(cast.cleaveIntercepted?' intercepted':' · Provoke can intercept')
      +(includeFollowup?' · Party-wide '+(mapId==='biolabs-3f'?'Containment Shock':'Soul Resonance')+' follows':'')
      +' · '+Math.max(0,cast.remaining).toFixed(1)+'s';
  }
  // A field MVP's telegraphed zone is written by the same channel as a dedicated
  // boss, and it is avoidable by movement, so the warning has to say what to do
  // rather than only naming the attack.
  const mvp = cast.mvpId ? Object.values(FIELD_MVP_ENCOUNTERS).find(enc => {
    const field = state.maps?.[enc.mapId];
    return field?.monsters?.some(m => m.id === cast.mvpId);
  }) : null;
  const regional = mvp
    ? `${mvp.name} winds up · leave the ring to avoid it`
    : mapId==='thanatos-tower'?(cast.innerRadius?'Memory Seal · move inside the centre or beyond the ring':'Soul Rupture · leave the red circle')
    : mapId==='biolabs-3f'?'Containment Burst · stun the commander or leave the marked area':null;
  const warning = regional || (cast.markedId ? 'Sand Pact · gather around ' + (state.characters.find(c => c.id === cast.markedId)?.name || 'the marked ally') + ' to share damage' : mapId === 'lair' ? 'Sinkhole · leave the red circle' : cast.innerRadius ? 'Sanctuary Ring · move inside the centre or beyond the ring' : 'Dark Cross · leave the marked ground');
  return warning + ' · ' + Math.max(0, cast.remaining).toFixed(1) + 's';
}
function tacticsMarkup(c) {
  const t = effectiveTactics(c);
  const range = (key, label, min, max, step, help) => `<label class="tactics-setting"><span>${label}<output>${Math.round(t[key] * 100)}%</output></span><input type="range" data-tactics-key="${key}" min="${min}" max="${max}" step="${step}" value="${Math.round(t[key] * 100)}" aria-label="${label}"><small>${help}</small></label>`;
  return `<details class="tactics-details" data-character-id="${esc(c.id)}" ${tacticsExpanded ? 'open' : ''}><summary>Auto potions</summary>
    ${range('potionAt', 'HP potion below', 0, 95, 5, `Uses carried HP potions · ${carriedCount(c,'hp')} available · 0% disables.`)}
    ${range('spPotionAt', 'SP potion below', 0, 95, 5, `Uses carried SP potions · ${carriedCount(c,'sp')} available · 0% disables.`)}
  </details>`;
}
function renderInspector(units) {
  const previousDetails = $('inspector').querySelector('.tactics-details');
  if (previousDetails) tacticsExpanded = previousDetails.open;
  // Keep live sliders mounted while combat vitals change, especially during
  // touch drags or scrolling. Updating text in place avoids losing focus.
  if (previousDetails?.open && units.length === 1 && previousDetails.dataset.characterId === units[0].id) {
    const c = units[0], st = stats(c), party = partyOf(state, c);
    const where = c.mapId ? `${MAPS[c.mapId].name} · ${worldActivity(c)}` : c.status === 'down' ? 'Defeated · recover at camp' : 'Town';
    const values = [where, `${formatHp(c.hp)}/${formatHp(st.hp)} · ${Math.floor(c.sp)}/${st.sp}`, `${carriedCount(c,'hp')} HP · ${carriedCount(c,'sp')} SP carried`, party ? `${party.name} · ${isLeader(state,c) ? 'Leader' : 'Follower'}` : 'Solo'];
    $('inspector').querySelectorAll('.detail-row strong').forEach((node, i) => { if (values[i] !== undefined && node.textContent !== values[i]) node.textContent = values[i]; });
    const notes = previousDetails.querySelectorAll('.tactics-setting small');
    if (notes[0]) notes[0].textContent = `Uses carried HP potions · ${carriedCount(c,'hp')} available · 0% disables.`;
    if (notes[1]) notes[1].textContent = `Uses carried SP potions · ${carriedCount(c,'sp')} available · 0% disables.`;
    return;
  }
  if ($('inspector').contains(document.activeElement) && ['SELECT', 'INPUT'].includes(document.activeElement.tagName)) return;
  let content;
  if (!units.length) {
    content = '<div class="inspector-title">Choose your adventurer.</div><p>Select a portrait to monitor its status and tactics here. Stats, skills and job path open on the character sheet: right-click a portrait.</p>';
  } else if (units.length > 1) {
    const potions = units.reduce((n, c) => n + carriedCount(c,'hp'), 0);
    content = `<div class="inspector-title">${units.length} adventurers selected</div><p>Select one adventurer to adjust their auto-potion thresholds.</p><div class="detail-row"><span>Carried HP potions</span><strong>${potions}</strong></div><div class="detail-row"><span>Carried SP potions</span><strong>${units.reduce((n,c)=>n+carriedCount(c,'sp'),0)}</strong></div>`;
  } else {
    const c = units[0], st = stats(c), party = partyOf(state, c);
    const where = c.mapId ? `${MAPS[c.mapId].name} · ${worldActivity(c)}` : c.status === 'down' ? 'Defeated · recover at camp' : 'Town';
    content = `<div class="inspector-title">${esc(c.name)} <span class="tiny muted">${JOBS[c.job].name} · ${ROLE_LABELS[JOB_ROLES[c.job]]}</span></div>`
      + `<div class="detail-row"><span>Status</span><strong>${esc(where)}</strong></div>`
      + `<div class="detail-row"><span>HP / SP</span><strong>${formatHp(c.hp)}/${formatHp(st.hp)} · ${Math.floor(c.sp)}/${st.sp}</strong></div>`
      + `<div class="detail-row"><span>Potions</span><strong>${carriedCount(c,'hp')} HP · ${carriedCount(c,'sp')} SP carried</strong></div>`
      + `<div class="detail-row"><span>Party</span><strong>${party ? `${esc(party.name)} · ${isLeader(state, c) ? 'Leader' : 'Follower'}` : 'Solo'}</strong></div>`
      + tacticsMarkup(c)
      + `<div class="detail-actions"><button data-action="sheet">Character sheet</button>${party && !isLeader(state, c) ? '<button data-action="leader" title="Make this adventurer the party leader">Lead party</button>' : ''}</div>`
      + `<p class="tiny muted">${st.skill} · ${c.cast ? `Casting · ${c.cast.remaining.toFixed(1)}s` : c.cooldown > 0 ? `${c.cooldown.toFixed(1)}s cooldown` : 'ready'}</p>`;

  }
  if (content !== inspectorKey) { html('inspector', content); inspectorKey = content; }
}
// Parties persist until disbanded. Each card lists its members and offers the three
// party actions: deploy the whole party, add the selected camp adventurers, or disband.
function partyCards() {
  if (!state.parties.length) return '<div class="party-empty">No parties yet. Form one, name it, and choose its members to deploy them together.</div>';
  const joinable = selectedCharacters().filter(c => !c.partyId && !c.mapId);
  return state.parties.map(p => {
    const members = state.characters.filter(c => c.partyId === p.id), leader = members.find(c => c.id === p.leaderId);
    const full = members.length >= PARTY_SIZE;
    return `<div class="party-summary"><div class="party-head"><strong>${esc(p.name)}</strong><span>${members.length}/${PARTY_SIZE} · ${leader ? 'Leader ' + esc(leader.name) : 'No members'}</span></div>`
      + `<div class="party-members">${members.map(c => `<button class="party-member ${selected.has(c.id) ? 'active' : ''}" data-character="${c.id}" aria-pressed="${selected.has(c.id)}" title="${esc(c.name)} · ${ROLE_LABELS[JOB_ROLES[c.job]]}">${esc(c.name)} · ${JOBS[c.job].name}</button>`).join('') || '<span class="tiny muted">Empty · add camp adventurers below</span>'}</div>`
      + `<div class="party-tools"><button data-party-deploy="${p.id}" ${members.length ? '' : 'disabled'}>Deploy party</button><button data-party-add="${p.id}" ${joinable.length && !full && !members.some(c => c.mapId) ? '' : 'disabled'}>Add selected</button><button data-party-disband="${p.id}">Disband</button></div></div>`;
  }).join('');
}
// The party monitor on the command deck: every member of the focused adventurer's party.
function partyMonitor(units) {
  const focus = units.length === 1 ? units[0] : null, party = focus && partyOf(state, focus);
  if (!party) return `<div class="monitor-note">${units.length > 1 ? 'Several adventurers are selected. Select one party member to monitor its party.' : 'Select a party member to monitor the whole party here.'}</div>`;
  const members = state.characters.filter(c => c.partyId === party.id), leader = members.find(c => c.id === party.leaderId);
  return `<div class="party-monitor-head"><strong>${esc(party.name)}</strong><span>${members.length}/${PARTY_SIZE} · ${leader ? 'Leader ' + esc(leader.name) : 'No leader'}</span></div>`
    + `<div class="party-monitor-list">${members.map(c => {
      const st = stats(c), hp = Math.max(0, Math.min(100, c.hp / st.hp * 100));
      const state_ = c.status === 'down' ? 'status-danger' : c.hp / st.hp <= 0.3 ? 'status-warning' : '';
      return `<button class="party-monitor-row ${selected.has(c.id) ? 'active' : ''}" data-character="${c.id}" aria-pressed="${selected.has(c.id)}"><img src="${sprites.portrait(c)}" alt="" draggable="false"><span class="pm-name"><strong>${esc(c.name)}</strong><small>${JOBS[c.job].name} · Lv. ${c.level}</small></span><span class="hp-track"><i style="width:${hp}%"></i></span><span class="status ${state_}">${c.mapId ? esc(MAPS[c.mapId].name) : 'Town'} · ${c.status === 'camp' ? 'Resting' : c.status === 'down' ? 'Defeated' : esc(worldActivity(c))}</span></button>`;
    }).join('')}</div>`;
}
// Orders and the party monitor share the command deck; the deck remembers which is open.
const partyTray=$('pane-party');
if(typeof ResizeObserver==='function') {
  new ResizeObserver(()=>{
    partyTray.closest('.command-deck').style.setProperty('--party-tray-measured',partyTray.offsetHeight+'px');
  }).observe(partyTray);
}
function renderCommandDeck() {
  const open=commandTab==='party', trigger=$('tab-party'), tray=$('pane-party');
  trigger.closest('.command-deck').dataset.partyOpen=String(open);
  trigger.setAttribute('aria-expanded',String(open));
  tray.inert=!open;
  tray.setAttribute('aria-hidden',String(!open));
  const onMap=Boolean(ready&&renderer&&selectedCharacters().some(c=>c.mapId===renderer.mapId&&c.hp>0&&c.status!=='down'&&c.order!=='retreat'));
  $('auto-battle').disabled=!onMap;
  $('pane-orders').querySelector('[data-action="retreat"]').disabled=!onMap;
}
function closePartyTray({restoreFocus=false}={}) {
  if(commandTab!=='party')return;
  if(restoreFocus||$('pane-party').contains(document.activeElement))$('tab-party').focus({preventScroll:true});
  commandTab='orders';renderCommandDeck();
}
// A new party takes its name and members in one step. The first checked adventurer leads.
function partyCreate() {
  if (state.parties.length >= MAX_PARTIES) return toast(`You can keep at most ${MAX_PARTIES} parties. Disband one first.`);
  const free = state.characters.filter(c => !c.partyId);
  if (free.length < 2) return toast('Two adventurers who are not in a party yet are needed.');
  showModal('Name your party.', `<p>Choose the members who travel together. A party stays on your roster, with its name and members, until you disband it.</p>`
    + `<form id="party-form"><label class="form-label" for="party-name">Party name</label><input id="party-name" name="name" type="text" maxlength="20" placeholder="Morning hunt"><fieldset class="party-picker"><legend>Members · first checked leads</legend>${free.map(c => `<label class="party-pick"><input type="checkbox" name="member" value="${c.id}" ${selected.has(c.id) ? 'checked' : ''}><span><strong>${esc(c.name)}</strong> · ${JOBS[c.job].name} · ${c.mapId ? esc(MAPS[c.mapId].name) : 'Town'}</span></label>`).join('')}</fieldset>${modalError}`
    + `<div class="modal-footer"><span>Party members deploy together from the Party section.</span><button class="primary" type="submit">Form party</button></div></form>`, 'PARTY');
  $('party-form').onsubmit = event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget), ids = data.getAll('member');
    issue({ type: 'party', name: data.get('name'), ids, leaderId: ids[0] }, { close: true });
  };
}
function deployment(destinationId = renderer.mapId, partyId = null) {
  const parties = state.parties.filter(p => state.characters.some(c => c.partyId === p.id));
  const loose = selectedCharacters().filter(c => !c.partyId);
  if (!parties.length && !loose.length) return toast('Form a party, or select adventurers, first.');
  const groups = [
    ...parties.map(p => ({ id: p.id, label: p.name, ids: state.characters.filter(c => c.partyId === p.id).map(c => c.id) })),
    ...(loose.length ? [{ id: 'selection', label: 'Selected adventurers', ids: loose.map(c => c.id) }] : []),
  ];
  const chosen = groups.some(g => g.id === partyId) ? partyId : groups[0].id;
  const destination = MAPS[destinationId] ? destinationId : renderer.mapId;
  deploymentDraft = { destination, group: chosen };
  const entries = ATLAS_REGIONS.flatMap(region => region.destinations.filter(map => Object.hasOwn(MAPS, map.id)).map(map => ({ ...map, region: region.id })));
  entries.sort((a,b) => Number(b.id === destination) - Number(a.id === destination));
  const initialRegion = regionForMap(destination)?.id || 'all';
  showModal('Choose your destination', `<form id="deployment-form">
    <p class="deploy-intro">Choose a group and a field. Viewing a map never moves your adventurers.</p>
    <fieldset class="deploy-groups"><legend>Who travels</legend>${groups.map(g => `<label class="deploy-group"><input type="radio" name="group" value="${esc(g.id)}" ${g.id === chosen ? 'checked' : ''}><span><strong>${esc(g.label)}</strong><small>${g.ids.map(id => esc(state.characters.find(c => c.id === id).name)).join(', ')}</small></span></label>`).join('')}</fieldset>
    <div class="deploy-heading"><div><span class="eyebrow">DESTINATION</span><h3>Where to?</h3></div><button type="button" class="atlas-back" data-open-atlas="deployment">Browse the world atlas ↗</button></div>
    <div class="deploy-filters"><label>Region <select id="deploy-region"><option value="all">All regions</option>${ATLAS_REGIONS.map(r => `<option value="${esc(r.id)}" ${r.id === initialRegion ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label><label>Find a map <input id="deploy-search" type="search" placeholder="Search all destinations" autocomplete="off"></label><span id="deploy-count" role="status"></span></div>
    <div class="deploy-map-grid" aria-label="Choose a destination">${entries.map(m => `<label class="deploy-map" data-deploy-map="${esc(m.id)}" data-region="${esc(m.region)}" data-search="${esc(`${m.name} ${m.note} ${MAPS[m.id]?.roCode || ''} ${(MAPS[m.id]?.species || []).map(id => MONSTERS[id]?.name || '').join(' ')}`.toLowerCase())}">
      <input type="radio" name="destination" value="${esc(m.id)}" ${m.id === destination ? 'checked' : ''}>
      <img src="${mapPreview(esc(m.id))}" loading="lazy" decoding="async" alt="">
      <span class="deploy-map-copy"><small>${esc(m.type)} · LV. ${m.min}–${m.max}${m.id === renderer.mapId ? ' · VIEWING' : ''}</small><strong>${esc(m.name)}</strong><em>${esc((MAPS[m.id]?.species || []).map(id => MONSTERS[id]?.name).filter(Boolean).slice(0, 2).join(' · '))}</em></span><span class="deploy-map-check" aria-hidden="true">✓</span></label>`).join('')}</div>
    <p id="deploy-empty" hidden>No maps found. Try another search.</p>${modalError}
    <div class="modal-footer deploy-footer"><span>Selected: <strong id="deploy-selected">${esc(MAPS[destination].name)}</strong><small>In combat? Retreat before redeploying.</small><small id="deploy-soul-seal-note" role="status" hidden></small></span><button type="submit" class="primary">Begin expedition <span>↗</span></button></div></form>`, 'PLAN AN EXPEDITION');
  modal.classList.add('deployment-dialog'); modal.scrollTop = 0;
  const updateFilter = () => {
    const query = $('deploy-search').value.trim().toLowerCase();
    const region = $('deploy-region').value;
    let count = 0;
    for (const card of $('deployment-form').querySelectorAll('[data-deploy-map]')) {
      const visible = query ? card.dataset.search.includes(query) : region === 'all' || card.dataset.region === region;
      card.hidden = !visible; if (visible) count++;
    }
    $('deploy-count').textContent = `${count} ${count === 1 ? 'map' : 'maps'}`;
    $('deploy-empty').hidden = count > 0;
  };
  $('deploy-search').oninput = updateFilter;
  $('deploy-region').onchange = () => { $('deploy-search').value = ''; updateFilter(); };
  const updateSoulSealNote=()=>{
    const note=$('deploy-soul-seal-note');
    const group=groups.find(g=>g.id===deploymentDraft.group);
    note.hidden=!canStartSoloControls()||deploymentDraft.destination!=='thanatos-tower'||!group;
    note.textContent=note.hidden?'':thanatosDeploymentError(group.ids)||'Soul Shield: four party members must hold seals together.';
  };
  $('deployment-form').onchange = event => {
    if (event.target.name === 'group') deploymentDraft.group = event.target.value;
    if (event.target.name === 'destination') {
      deploymentDraft.destination = event.target.value;
      $('deploy-selected').textContent = MAPS[event.target.value].name;
    }
    updateSoulSealNote();
  };
  updateFilter();updateSoulSealNote();
  $('deployment-form').onsubmit = event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget), mapId = data.get('destination'), group = groups.find(g => g.id === data.get('group'));
    if (!group) return error('Choose a party, or select adventurers, to deploy.');
    const cmd = group.id === 'selection' ? { type: 'deploy', mapId, ids: group.ids } : { type: 'deploy', mapId, partyId: group.id, ids: group.ids };
    if (issue(cmd, { close: true, quiet: true })) { coachDismissed = true; switchMap(mapId);
      const actor=state.characters.find(c=>group.ids.includes(c.id));
      if(MAPS[mapId].arrivalZoom && actor){renderer.camera.zoom=MAPS[mapId].arrivalZoom;renderer.centerOn(actor);}
      // Party deploys steer the leader and the camera follows them; members fan out via formation.
      const lead = state.characters.find(c => group.ids.includes(c.id) && isLeader(state, c)) || actor;
      if (lead) { renderer.followId = lead.id; selected = new Set(group.ids); }
      toast('Expedition started. Your adventurers will farm automatically.'); }
  };
}
// The camp merchant sells a curated slice of the real Ragnarok Online equipment
// catalog (src/gear-catalog.json + src/gear-shop.json); every row shows the
// client's own item icon.
let shopSlot = 'weapon', shopFitOnly = false;
function shopPriceLabel(key) { return number(shopPrice(key)) + 'z'; }
// Set bonuses come out of rAthena's combo scripts as flat stats and percentages; show them
// with the same names the item lines use so the added value is readable at a glance.
const SET_STAT_LABELS = { atk: 'ATK', matk: 'MATK', def: 'DEF', mdef: 'MDEF', hp: 'Max HP', sp: 'Max SP',
  flee: 'Flee', hit: 'HIT', crit: 'Crit', critDamagePct: 'Critical damage', skillCritPct: 'Skill crit chance', magicDamagePct: 'Magic damage', speed: 'ASPD', str: 'STR', agi: 'AGI', vit: 'VIT', int: 'INT',
  dex: 'DEX', luk: 'LUK', hpRegen: 'HP recovery', spRegen: 'SP recovery', healPct: 'Direct healing', atkPct: 'ATK', matkPct: 'MATK',
  defPct: 'DEF', mdefPct: 'MDEF', hpPct: 'Max HP', spPct: 'Max SP', fleePct: 'Flee', critPct: 'Crit',
  speedPct: 'ASPD', aspdPct: 'ASPD', hitPct: 'HIT', ...TRAIT_LABELS };
function setBonusText(set) {
  return Object.entries(set.bonus || {}).map(([key, value]) => {
    if ((set.progression || set.legacyProgression) && key === 'speed') return `Attack interval −${value}%`;
    if ((set.progression || set.legacyProgression) && key === 'spRegen') return `SP recovery +${(value * .02).toFixed(2)}/s`;
    if (set.accessoryPair && key === 'crit') return `Basic crit chance +${value}%`;
    if ((set.progression || set.legacyProgression) && key === 'crit') return `Crit chance +${value}%`;
    return `${SET_STAT_LABELS[key] || key} ${key.endsWith('Pct') ? `+${value}%` : `${value > 0 ? '+' : ''}${value}`}`;
  }).join(' · ');
}
// Upstream grants some effects this game has no model for (elemental resistance, perfect
// dodge, cast delay). Say so next to the modelled part rather than dropping it silently.
function setUnmodelledText(set) {
  const count = (set.unmodelled || []).length;
  if (!count) return '';
  return `+${count === 1 ? '1 effect' : `${count} effects`} this game does not model`;
}
function setGatesText(set) {
  return (set.requires || []).map(rule => rule.on === 'Refine'
    ? `${GEAR_SLOTS[rule.slot] || rule.slot} refine +${rule.value}`
    : `Base Lv. ${rule.op}${rule.value}`).join(' · ');
}
// One line per set an item belongs to, naming the other pieces it needs.
function gearSetPieceName(id) {
  return GEAR_ITEMS[id]?.name || Object.values(GEAR_ITEMS).find(item => String(item.roId) === id)?.name || `#${id}`;
}
function gearSetLines(item) {
  const piece = gearSetPieceId(item);
  return gearSetsFor(piece).map(set => {
    const others = set.items.filter(id => id !== piece).map(gearSetPieceName);
    return `<small class="set-line">Set: ${esc(set.name)} — needs ${esc(others.join(', '))}${set.accessoryPair ? ' (either accessory slot)' : ''} · ${esc(setBonusText(set))}${setUnmodelledText(set) ? ` ${esc(setUnmodelledText(set))}` : ''}${setGatesText(set) ? ` (${esc(setGatesText(set))})` : ''}</small>`;
  }).join('');
}
// The Camp Merchant carries early and midgame gear only. Group stock by equip level.
const SHOP_BANDS = [[0, 15, 'Base Lv. 1–15'], [16, 40, 'Base Lv. 16–40'], [41, 70, 'Base Lv. 41–70'], [71, 80, 'Base Lv. 71–80']];
function shopBand(item) { return SHOP_BANDS.findIndex(([low, high]) => (item.equipLevel || 0) >= low && (item.equipLevel || 0) <= high); }
function shopStock() {
  const eligible = shopFitOnly ? state.characters.filter(c => !c.mapId) : null;
  const stock = GEAR_SHOP.filter(key => (!isArmoryId(key)||armoryAdmitted())&&gearFitsSlot(GEAR_ITEMS[key], shopSlot)
    && (!eligible || eligible.some(c => canEquipGear(c.job, key, c.level) && (shopSlot!=='shield'||!shieldEquipBlock(c)))))
    .map(key => GEAR_ITEMS[key]);
  return SHOP_BANDS.map((band, index) => ({ band, items: stock.filter(item => shopBand(item) === index) }))
    .filter(group => group.items.length);
}
// Roster Slot Unlock Milestones — relocated from the left map rail into Guild & Recruitment.
function rosterMilestoneMarkup() {
  const forestNow = Math.min(35, state.milestones.forestKills || 0);
  const miniNow = Math.min(15, state.milestones.miniBossKills || 0);
  const mapsNow = Math.min(3, Object.keys(state.milestones.miniBossMaps || {}).length);
  const entries = [
    { slot: 'Forest hunt', done: forestNow >= 35, title: `Clear ${MAPS.forest.name}`, sub: `${forestNow} / 35 enemies defeated`, pct: Math.round(forestNow / 35 * 100) },
    { slot: 'Miniboss hunter', done: miniNow >= 5, title: 'Defeat 5 field minibosses', sub: `${Math.min(miniNow, 5)} / 5 minibosses`, pct: Math.round(Math.min(miniNow, 5) / 5 * 100) },
    { slot: 'Field veteran', done: miniNow >= 15 && mapsNow >= 3, title: 'Hunt 15 minibosses across 3 fields', sub: `${miniNow} / 15 minibosses · ${mapsNow} / 3 fields`, pct: Math.round(Math.min(miniNow / 15, mapsNow / 3) * 100) },
  ];
  return `<div class="guild-milestone-grid">${entries.map(m => `<article class="guild-milestone-card ${m.done ? 'is-complete' : ''}">
    <div class="guild-milestone-top"><span>${m.slot}</span><span>${m.done ? '✓ Unlocked' : '◇ Locked'}</span></div>
    <strong>${esc(m.title)}</strong>
    <small>${esc(m.sub)}</small>
    <div class="progress"><i style="width:${m.pct}%"></i></div>
  </article>`).join('')}</div>`;
}



// Retired encounters must not hide records or cards a player already earned.
// They remain outside current-placement completion totals until placed again.
function looseCardTotal(id) {
  return looseCardStacks(state.inventory,id).reduce((total,stack) => total + stack.count,0);
}
function visibleCardIds(character = null) {
  const extras = [...Object.keys(state.inventory.cards || {}), ...Object.keys(state.inventory.rankedCards || {}), ...Object.keys(state.collection?.cards || {}), character?.card]
    .filter(id => id && CARDS[id]?.art && (looseCardTotal(id) > 0 || state.collection?.cards?.[id] || character?.card === id));
  return [...new Set([...PLACED_CARDS, ...extras])];
}
function visibleMonsterIds(records) {
  return [...new Set([...PLACED_MONSTERS, ...Object.keys(records.monsters || {}).filter(id => MONSTERS[id] && records.monsters[id] > 0)])];
}

// Discover remains a progress ledger. The separate Index is read-only reference.
let codexMode = 'discover', cardAlbumTab='deposits';
const codexIndexView = {query:'', group:'all', page:0, ownedLink:true, obtainableOnly:true};
function collectionBook(opts) {
  if (opts !== true) { codexSection = 'all'; codexMode = 'index'; }
  ensureRecords(state);
  const records = state.collection;
  const modeSwitch = `<div class="codex-mode-switch" role="group" aria-label="Codex view">
    <button type="button" data-codex-mode="discover" aria-pressed="${codexMode==='discover'}">Discover</button>
    <button type="button" data-codex-mode="index" aria-pressed="${codexMode==='index'}">Index</button></div>`;

  const albumWorkspace=codexMode==='album';
  const showCodex = content => showModal(albumWorkspace?'Cards & album':'Collection book', `<div class="codex-shell">
    ${albumWorkspace?'<nav class="redesign-subnav"><button type="button" data-hud-owned-cards>Owned cards</button><button type="button" aria-pressed="true" disabled>Album &amp; Decks</button></nav>':`<div class="hub-lead-banner"><p>Discoveries record your adventures. Use the Index to look up any item or card without unlocking it.</p></div>${modeSwitch}`}
    <div class="codex-view">${content}</div>
  </div>`, albumWorkspace?'BAG · CARDS':'ADVENTURER CODEX', {hub:albumWorkspace?'cards':'book'});
  if (codexMode === 'caps') { showCodex(stackingCapsMarkup()); return; }
  if (codexMode === 'album') {
    showCodex(allowCardMutation()?cardAlbumMarkup(state,cardAlbumTab,esc)+modalError:`<p class="muted">${esc(cardSyncMessage({needsReload:cardCommitNeedsReload,signedIn:hasCloudProgress(),conflict:cloudConflict,capable:cardSaveCapable,protectedSlot:isProtectedCardSave(currentKeys),writable:cloudWriteAllowed,verified:cloudToken!==null||cardSlotEmptyConfirmed,storageBlocked:cardStorageBlocked}))}</p>`);
    return;
  }
  if (codexMode === 'index') {
    codexIndexView.armory=armoryAdmitted();
    codexIndexView.forge=unlocksForgeGear();
    codexIndexView.solo=soloControlsEnabled;
    codexIndexView.fieldCards=tracksStagedFieldCards();
    showCodex(codexIndexMarkup(records,codexIndexView));
    mountCodexIndex($('codex-index'), records, codexIndexView);
    return;
  }
  const allAch = achievementState(state);
  const claimedCount = allAch.filter(a => a.claimedAt !== null).length;
  const seenMonsters = PLACED_MONSTERS.filter(id => records.monsters[id]).length;
  const foundCards = PLACED_CARDS.filter(id => records.cards[id]).length;
  const totalGear = Object.keys(GEAR_ITEMS).length;
  const foundGearIds = Object.keys(records.items).filter(id => GEAR_ITEMS[id]);
  const foundGear = foundGearIds.length;

  const kpis = `<div class="codex-kpi-grid">
    <div class="hub-kpi-card is-zeny"><small>Trophies Claimed</small><strong>${claimedCount} / ${allAch.length}</strong><div class="progress"><i style="width:${Math.round(claimedCount / Math.max(1, allAch.length) * 100)}%"></i></div></div>
    <div class="hub-kpi-card is-accent"><small>Bestiary Recorded</small><strong>${seenMonsters} / ${PLACED_MONSTERS.length}</strong><div class="progress"><i style="width:${Math.round(seenMonsters / PLACED_MONSTERS.length * 100)}%"></i></div></div>
    <div class="hub-kpi-card is-accent"><small>Cards Discovered</small><strong>${foundCards} / ${PLACED_CARDS.length}</strong><div class="progress"><i style="width:${Math.round(foundCards / PLACED_CARDS.length * 100)}%"></i></div></div>
    <div class="hub-kpi-card"><small>Equipment Discovered</small><strong>${foundGear} / ${totalGear}</strong><div class="progress"><i style="width:${Math.round(foundGear / Math.max(1, totalGear) * 100)}%"></i></div></div>
  </div>`;

  const subtabs = `<div class="codex-subtabs" role="group" aria-label="Discovery sections">
    ${[['all', 'All Records'], ['trophies', `Achievements (${claimedCount}/${allAch.length})`], ['monsters', `Monsters (${seenMonsters}/${PLACED_MONSTERS.length})`], ['cards', `Cards (${foundCards}/${PLACED_CARDS.length})`], ['gear', `Equipment (${foundGear}/${totalGear})`]].map(([id, label]) =>
      `<button type="button" class="codex-subtab ${codexSection === id ? 'is-on' : ''}" data-codex-tab="${id}" aria-pressed="${codexSection===id}">${esc(label)}</button>`
    ).join('')}
  </div>`;

  const achievements = `<section class="codex-section" ${codexSection !== 'all' && codexSection !== 'trophies' ? 'hidden' : ''}>
    <h3><span>Adventurer Achievements</span><small class="tiny muted">One-time Zeny bounties</small></h3>
    <div class="codex-trophy-grid">${allAch.map(a => {
      const stateCls = a.claimedAt !== null ? 'is-claimed' : a.complete ? 'is-ready' : 'is-locked';
      const claim = a.claimedAt !== null
        ? '<span class="codex-claimed-pill">Claimed</span>'
        : `<button data-achievement-claim="${a.id}" ${a.complete ? '' : 'disabled'}>${a.complete ? `Claim · ${number(a.reward)}z` : `${number(a.reward)}z`}</button>`;
      return `<article class="codex-trophy-card ${stateCls}">
        <div class="codex-medal" aria-hidden="true">${a.claimedAt !== null ? '★' : a.complete ? '✦' : '◇'}</div>
        <div class="codex-trophy-copy"><strong>${esc(a.name)}</strong><p>${esc(a.text)}</p></div>
        ${claim}
      </article>`;
    }).join('')}</div>
  </section>`;

  const monsters = `<section class="codex-section" ${codexSection !== 'all' && codexSection !== 'monsters' ? 'hidden' : ''}>
    <h3><span>Monsters · ${seenMonsters} / ${PLACED_MONSTERS.length}</span><small class="tiny muted">Bestiary stamps</small></h3>
    <div class="codex-monster-grid">${visibleMonsterIds(records).map(id => {
      const mob = MONSTERS[id], seen = records.monsters[id];
      return `<article class="codex-stamp-card ${seen ? 'is-seen' : 'is-unseen'}">
        <div class="codex-stamp-frame"><img src="${sprites.monsterPortrait(id)}" alt="" loading="lazy"></div>
        <strong>${seen ? esc(mob.name) : '???'}</strong>
        <small>${seen ? `${number(seen)} defeated` : 'Not yet recorded'}</small>
      </article>`;
    }).join('')}</div>
  </section>`;

  const cards = `<section class="codex-section" ${codexSection !== 'all' && codexSection !== 'cards' ? 'hidden' : ''}>
    <h3><span>Cards · ${foundCards} / ${PLACED_CARDS.length}</span><small class="tiny muted">300×400 RO card binder</small></h3>
    <div class="ro-card-grid">${visibleCardIds().map(id => [id, CARDS[id]]).map(([id, card]) => {
      const hasFound = Boolean(records.cards[id]), loose = looseCardTotal(id);
      return `<article class="ro-card-tile ${hasFound ? 'is-owned' : 'is-unfound'}">
        <div class="ro-card-frame">
          <img src="${esc(card.art)}" alt="${hasFound ? esc(card.name) : 'Undiscovered card'}" loading="lazy">
          <span class="ro-card-qty">${hasFound ? (loose ? `Found · ×${loose}` : 'Found') : 'Locked'}</span>
        </div>
        <div class="ro-card-meta">
          <div class="ro-card-title-row"><img class="gear-icon" src="${esc(card.icon)}" alt="" width="18" height="18"><strong>${hasFound ? esc(card.name) : '???'}</strong></div>
          <p>${hasFound ? esc(cardStarEffectText(id,0)) : 'Not yet found in the field.'}</p>
        </div>
      </article>`;
    }).join('')}</div>
  </section>`;

  const lockedGearIds = [];
  for (const [id,item] of Object.entries(GEAR_ITEMS)) {
    if(lockedGearIds.length>=8)break;
    if(!records.items[id]&&gearIconPath(item))lockedGearIds.push(id);
  }
  const gearShowcase = `<div class="codex-gear-strip">${foundGearIds.slice(0, 36).map(id => {
      const item = GEAR_ITEMS[id], icon = gearIconPath(item);
      return `<span class="codex-gear-chip">${icon ? `<img src="${esc(icon)}" alt="" loading="lazy">` : ''}${esc(item.name)}</span>`;
    }).join('')}${lockedGearIds.map(id=>`<span class="codex-gear-chip is-unseen"><img src="${esc(gearIconPath(GEAR_ITEMS[id]))}" alt="" loading="lazy">???</span>`).join('')}
    ${foundGearIds.length > 36 ? `<span class="codex-gear-chip">+${foundGearIds.length - 36} discovered</span>` : ''}</div>`;

  const equipmentSec = `<section class="codex-section" ${codexSection !== 'all' && codexSection !== 'gear' ? 'hidden' : ''}>
    <h3><span>Equipment Discovery · ${foundGear} / ${totalGear}</span><small class="tiny muted">Collected gear and shadowed entries</small></h3>
    ${gearShowcase}
  </section>`;

  showCodex(`${kpis}${subtabs}${achievements}${monsters}${cards}${equipmentSec}${modalError}`);
}

// Preserve local browse/selection state while the existing pet commands persist game state.
const petSanctuary = {panel:'companions', grade:'all', pet:null, owner:null};
function petsModal({ restoreFocus = false } = {}) {
  ensureRecords(state);
  showModal('Pets & eggs', petSanctuaryMarkup(state, sprites, petSanctuary) + modalError,
    'ADVENTURER CAMP', {hub:'pets'});
  const body = $('modal-body');
  const view = body.querySelector('.pet-sanctuary');
  if (restoreFocus) view.querySelector('[data-pet-panel][aria-pressed="true"]').focus({preventScroll:true});
  const refresh = (focusSelector) => {
    const scroll = modal.scrollTop;
    const bodyScroll = body.scrollTop;
    petsModal();
    body.querySelector(focusSelector)?.focus({preventScroll:true});
    modal.scrollTop = scroll;
    body.scrollTop = bodyScroll;
  };
  view.addEventListener('click', event => {
    const section = event.target.closest('[data-pet-panel]');
    const preview = event.target.closest('[data-pet-preview]');
    const pager = event.target.closest('[data-pet-page]');
    if (section) {
      petSanctuary.panel = section.dataset.petPanel;
      refresh('[data-pet-panel][aria-pressed="true"]');
      animateHubSection($('modal-body'),{stationary:true});
    } else if (pager) {
      petSanctuary.page = Number(pager.dataset.petPage);
      petSanctuary.pet = null;
      refresh('[data-pet-preview][aria-pressed="true"]');
    } else if (preview) {
      petSanctuary.pet = preview.dataset.petPreview;
      refresh('[data-pet-preview][aria-pressed="true"]');
    }
  });
  view.addEventListener('change', event => {
    if (event.target.id === 'pet-grade-filter') {
      petSanctuary.grade = event.target.value;
      petSanctuary.page = 0;
      refresh('#pet-grade-filter');
    } else if (event.target.id === 'pet-owner') {
      petSanctuary.owner = event.target.value;
      refresh('#pet-owner');
    }
  });
}

function dismissAccountManagement() {
  if(friendsManagement){
    friendsManagement.dispose();
    friendsManagement=null;
    void accountPanels.refresh();
  }
  guildManagement?.dispose();
  guildManagement = null;
}
function showAccountGuild() {
  const signedIn = ready && currentSession?.mode === 'cloud' && !!currentSession.token;
  const available = signedIn && socialCapabilities.accountGuilds;
  const info = !signedIn ? 'Sign in to manage a player guild.' : 'Guilds are not enabled for this account.';
  showModal('Guild',available?'<div id="guild-management" class="guild-management" hidden></div>':`<p class="muted">${info}</p>`,
    'ACCOUNT SOCIAL',{hub:'account-guild'});
  if(!available)return;
  const mount=$('guild-management');
  guildManagement=createAccountSocial({
    guildMount:mount,socialMount:mount,guildManagementOnly:true,
    api:{
      getGuild:()=>socialRequest((base,token)=>cloudGuild(base,token,worldNetwork)),
      mutateGuild:(operation,data)=>socialRequest((base,token)=>cloudGuildAction(base,token,operation,data,worldNetwork)),
    },
  });
  guildManagement.sync({username:currentSession.username,accountGuilds:true,tab:'guild',visible:true});
}
function showAccountFriends() {
  if(!accountChatOffered('friends'))return;
  showModal('Friends','<div id="friends-management" class="guild-management" hidden></div>',
    'ACCOUNT SOCIAL',{hub:'account-friends'});
  const mount=$('friends-management');
  friendsManagement=createAccountSocial({
    guildMount:mount,socialMount:mount,friendsManagementOnly:true,
    api:{
      getFriends:()=>socialRequest((base,token)=>cloudFriends(base,token,worldNetwork)),
      mutateFriends:async(operation,name)=>{
        const data=await socialRequest((base,token)=>cloudFriendAction(base,token,operation,name,worldNetwork));
        if(operation==='remove'||operation==='block'){
          accountPanels.sync({username:'',visible:false});
          syncAccountChat();
        }
        return data;
      },
    },
  });
  friendsManagement.sync({username:currentSession.username,accountSocial:true,tab:'friends',visible:true});
}
function openGuildChatFromManagement() {
  if(!accountChatOffered('guild'))return;
  closeModal();
  chatUi.tab='guild'; chatUi.minimized=false; showLocalSocial=false;
  saveChatUi(); chatKey=''; renderChat(); void accountPanels.refresh();
}

// The adventurer roster and expedition quest pages use the single active layout.
function guildPanel({expeditions=false}={}) {
  const g = guildState(state);
  const members = `<div class="guild-member-grid">${g.members.map(c => `<article class="guild-member-card">
    <img src="${sprites.portrait(c)}" alt="">
    <div>
      <strong>${esc(c.name)}</strong>
      <small>${esc(JOBS[c.job].name)} · Base Lv.${c.level} / Job ${c.jobLevel}${c.partyId ? ' · Party member' : ''}</small>
    </div>
    <span class="bounty-status-badge ${c.mapId ? 'is-active' : ''}">${c.mapId ? esc(MAPS[c.mapId].name) : 'At camp'}</span>
  </article>`).join('')}</div>`;

  const quest = g.quest
    ? `<div class="guild-quest">
        <div style="display:flex;justify-content:space-between;align-items:center"><span class="eyebrow">EXPEDITION QUEST · STAGE ${GUILD_QUESTS.indexOf(g.quest) + 1} OF ${GUILD_QUESTS.length}</span><strong style="color:var(--zeny-ink)">Reward · ${number(g.quest.reward)} Zeny</strong></div>
        <h3>${esc(g.quest.name)}</h3>
        <p>${esc(g.quest.text)}</p>
        <div class="progress"><i style="width:${Math.min(100, g.progress / g.quest.count * 100)}%"></i></div>
        <div class="detail-row"><span>Progress · ${number(g.progress)} / ${number(g.quest.count)}</span><button data-guild-quest-claim ${g.progress >= g.quest.count ? '' : 'disabled'}>Claim · ${number(g.quest.reward)}z</button></div>
      </div>`
    : '<div class="guild-quest"><span class="eyebrow">EXPEDITION QUESTS COMPLETE</span><h3>Hall of Legends</h3><p>Your roster has completed every expedition stage.</p></div>';

  if(expeditions){
    showModal('Expeditions',`<div class="redesign-quest-pages">${quest}<section class="camp-panel"><h3>Roster unlock milestones</h3>${rosterMilestoneMarkup()}</section><button data-codex-achievements>View achievements</button></div>${modalError}`,'QUESTS · EXPEDITIONS',{hub:'expeditions'});
    return;
  }
  showModal('Roster',`<section class="camp-panel"><h3>Your adventurers</h3><p>Manage the characters on your account. To create or join a guild with other players, open Guild.</p>${members}</section>`,'PARTY',{hub:'guild'});
}
// A Tower uses the main world and main controls. An interrupted run returns
// adventurers to their prior assignments; only validated floor clears persist.
function towerPracticeParty(pilot=null) {
  towerPilotLobby=pilot;
  const best=pilot?.progress.regularBest??state.milestones.towerWeekly?.best??0;
  const checkpoint=best===100?96:resumeFloor(best);
  const choices=state.characters.map(c=>{
    const available=c.hp>0&&c.status!=='down'&&c.order!=='retreat';
    return `<label class="tower-party-option"><input type="checkbox" data-tower-character value="${esc(c.id)}" ${available?'checked':'disabled'}><img src="${esc(sprites.portrait(c))}" alt=""><span><b>${esc(c.name)}</b><small>${esc(JOBS[c.job]?.name||c.job)} · Lv. ${c.level}</small></span><small>${available?'Ready':c.hp<=0?'Fallen':'Unavailable'}</small></label>`;
  }).join('');
  const floors=Array.from({length:Math.floor((checkpoint-1)/5)+1},(_,i)=>1+i*5).map(f=>`<option value="${f}" ${f===checkpoint?'selected':''}>Floor ${f}</option>`).join('');
  showModal('Challenger Tower',`<section class="tower-lobby">
  <header class="tower-lobby-hero"><span>EXPLORATION / CHALLENGER TOWER</span><strong>Choose your ascent</strong><p>${pilot?'<b>Owner live test:</b> Rewards save to this test roster only.':'<b>Preview only:</b> No loot is awarded.'}</p></header>
  <div class="tower-lobby-path"><label>Mode<select id="tower-mode"><option value="regular">Weekly</option><option value="endless">Infinite</option></select></label><label>Start at<select id="tower-start-floor">${floors}</select></label></div>
  <div class="tower-lobby-brief"><b id="tower-mode-progress">Regular best: ${best}/100</b><p>Weekly MVPs use their normal field drops. Infinite rewards Enchanting Dust only.</p></div>
  <fieldset class="tower-lobby-party"><legend>Party <small>1–5 living adventurers</small></legend>${choices}</fieldset>
  <details><summary>Battle and recovery</summary><p>A living Priest can cast Resurrection on a fallen ally in range. If the party falls, leave the Tower and use Revive or Recover on the roster. Tower-only healing does not carry into the field. Damage and spent supplies do.</p></details>
  <p id="tower-practice-error" role="status"></p><footer><button data-tower-launch>Enter Tower</button></footer></section>`,pilot?'OWNER SANDBOX · CLOUD REWARDS':'CHALLENGER TOWER · PREVIEW');
  if(pilot){
    if(state.characters.some(c=>c.job==='ranger'))warmTowerArrowStorm();
    warmSelectedTowerFloor();
  }
}
async function openTowerEntry(){
  if(!isTowerPilotPagesHost(location.hostname)&&new URLSearchParams(location.search).get('tower-pilot')!=='1'){towerPracticeParty();return;}
  if(pilotEntryPending||towerPilotLive||!cloudReady()||currentSession?.slot!==1||soloActive||towerLive){
    toast('Sign in to the eligible account and open its main save to test Tower rewards.');return;
  }
  pilotEntryPending=true;
  try{
    const session=currentSession,keys=currentKeys;
    const pilot={session,keys,owner:()=>session===currentSession&&keys===currentKeys};
    pilot.saveChecker=createTowerSaveChecker(backgroundWorkerUrl());
    pilot.client=towerPilotClient({apiBase:getApiBase(),token:session.token,onFrame:f=>{
      if(f&&towerPilotLive===pilot)acceptOwnerTowerPilotFrame(pilot,f);
    }});
    const r=await pilot.client.progress();
    if(!pilot.owner())return;
    if(!r.ok){toast('The reward-enabled Tower test is not available on this account yet.');return;}
    if(r.frame){await launchOwnerTowerPilot(pilot,r.frame.characters.map(c=>c.id),r.frame);return;}
    pilot.progress=r.progress;towerPracticeParty(pilot);
  }catch(e){toast(e.message||'Could not check the Tower test.');}
  finally{pilotEntryPending=false;}
}
async function adoptOwnerTowerPilotSave(pilot,cloud){
  const {keys}=pilot,raw=JSON.stringify(cloud.envelope),now=Date.now();
  const checked=await pilot.saveChecker?.check(raw,backgroundReaderFlags(),now);
  if(!pilot.owner())throw Error('The Tower account changed.');
  const verified=checked??decodeSave(raw,now);
  try{
    if(!pilot.owner())throw Error('Account changed');
    if(overflowSaves.hasProtectedMeta(keys.saveKey))await overflowSaves.put(keys.saveKey,raw,{held:false});
    else localStorage.setItem(keys.saveKey,raw);
    if(!pilot.owner()||savedDevice.getItem(keys.saveKey)!==raw)throw Error('Local cloud readback mismatch');
    await rememberCheckpoint(keys,cloud.checkpoint);
    if(!pilot.owner())return;
  }catch(e){
    if(pilot.owner()){cloudConflict=true;cloudWriteAllowed=false;cardCommitNeedsReload=true;}
    throw Error('The Tower result is in your cloud save. Reload before trying more actions.');
  }
  cloudToken=cloud.checkpoint;state=verified.state;checkpointRevision++;
  checkpointProgress=cloudSaveGuard.revision;cloudCheckpointRevision=checkpointRevision;cloudSaveGuard.confirm(checkpointProgress);
  clearUnconfirmedExit(savedDevice,keys);lastSave=performance.now();$('save-status').textContent='Cloud save confirmed';
}
// The account-save deadline applies only to the Tower; other saves retain
// their normal protocol. Do not start another write while an older one is
// uncertain. A timeout leaves the account's confirmed checkpoint intact.
function awaitTowerCheckpoint(work,signal){
  if(signal.aborted)return Promise.resolve(false);
  return new Promise(resolve=>{
    const ended=()=>resolve(false);
    signal.addEventListener('abort',ended,{once:true});
    Promise.resolve(work).then(result=>resolve(Boolean(result)),()=>resolve(false))
      .finally(()=>signal.removeEventListener('abort',ended));
  });
}
function towerEntryStatus(message,busy,status=''){
  const body=$('tower-practice-error'),button=modal.querySelector('[data-tower-launch]');
  if(body){body.textContent=message;body.dataset.stage=status;}
  if(!button)return;
  button.disabled=busy;
  button.textContent=busy?'Entering…':'Enter Tower';
  const lobby=modal.querySelector('.tower-lobby');
  if(lobby){lobby.setAttribute('aria-busy',String(busy));lobby.toggleAttribute('data-entry-pending',busy);}
}
async function launchOwnerTowerPilot(pilot,ids,existingFrame=null){
  if(towerPilotLive||!pilot.owner())return;
  towerPilotLobby=null;
  pilot.party=new Set(ids);pilot.previousMap=renderer.mapId;pilot.mapId=renderer.mapId;pilot.nextPulse=0;
  pilot.flow=towerPilotFlow({client:pilot.client,ownerStillCurrent:pilot.owner,
    flushField:async(action)=>{
      if(!pilot.owner())throw Error('The Tower account changed.');
      noteCloudProgress();
      // A camp-only roster has no running field clock to fold into a copy.
      // The server still verifies the same confirmed checkpoint and bytes
      // on admission or payout. Active farms and unconfirmed saves still flush.
      if(!state.characters.some(c=>c.mapId)&&!cloudSyncing&&cloudReady()&&
         cloudCheckpointIsCurrent()&&Number.isSafeInteger(cloudToken)&&cloudToken>0){
        if(action==='start')towerEntryStatus('Opening the Tower…',true,'admission');
        return cloudToken;
      }
      const signal=AbortSignal.timeout(8000);
      const synced=persist(undefined,{pilotFinish:true})&&await syncCloudSave(true,null,{
        fetchImpl:(input,options)=>fetch(input,{...options,signal}),waitForCurrent:work=>awaitTowerCheckpoint(work,signal)});
      if(!synced||!Number.isSafeInteger(cloudToken))
        throw Error('The cloud save could not be confirmed. Retry from this lobby.');
      if(action==='start')towerEntryStatus('Opening the Tower…',true,'admission');
      return cloudToken;
    },
    readCloud:()=>{
      const signal=AbortSignal.timeout(8000);
      return cloudGetSave(getApiBase(),pilot.session.token,1,(input,options)=>fetch(input,{...options,signal}),
        {checkpoint:true,cardSaveProtocol:2,...carryWire()});
    },
    adoptSnapshot:cloud=>adoptOwnerTowerPilotSave(pilot,cloud)});
  towerPilotLive=pilot;pilot.busy=true;
  const mode=existingFrame?.mode??$('tower-mode')?.value,floor=existingFrame?.floor??Number($('tower-start-floor')?.value);
  try{
    selected=new Set(ids);
    if(existingFrame)acceptOwnerTowerPilotFrame(pilot,existingFrame);
    else{
      towerEntryStatus('Checking your cloud save…',true,'save');
      // Paint the acknowledgement before serializing a large save.
      await new Promise(resolve=>setTimeout(resolve,40));
      await pilot.flow.start({mode,floor,party:ids});
    }
    if(towerPilotLive!==pilot)return;

    towerEntryStatus('',false);
    mountTowerControls();closeModal();renderTowerControls();
  }catch(e){
    if(towerPilotLive===pilot){
      towerPilotLive=null;towerPilotLobby=pilot;
      towerEntryStatus(e.name==='TimeoutError'?'Tower entry took too long. Retry from this lobby.':e.message,false,'retry');
    }
  }finally{pilot.busy=false;if(towerPilotLive===pilot)renderTowerControls();}
}
function startTowerWalk(session,characters,hall,kind){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return Promise.resolve();
  return new Promise(resolve=>{
    const walk=towerStairWalk(characters,hall,kind);
    session.stairWalk={walk,resolve};
    renderer.towerWalk=walk;
    renderTowerControls();
  });
}
function stopTowerWalk(session){
  if(!session.stairWalk)return false;
  const {resolve}=session.stairWalk;
  session.stairWalk=null;renderer.towerWalk=null;resolve();
  return true;
}
function tickTowerWalk(session,seconds){
  const walk=session.stairWalk?.walk;
  if(!walk||mapTransition)return;
  walk.time=Math.min(walk.duration,walk.time+seconds);
  if(walk.time>=walk.duration){stopTowerWalk(session);renderTowerControls();}
}
function acceptOwnerTowerPilotFrame(pilot,f){
  const projected=towerPilotView(state,f);if(!projected)return;
  const mapChanged=projected.mapId!==pilot.mapId;
  const changed=mapChanged||f.floor!==pilot.frame?.floor;
  // Resume may return an existing attempt with a different crew than the
  // lobby selection. Always use the authoritative IDs for the active run.
  const authoritativeParty=new Set(f.characters.map(c=>c.id));
  if([...authoritativeParty].some(id=>!pilot.party.has(id))||authoritativeParty.size!==pilot.party.size)
    selected=new Set(authoritativeParty);
  pilot.party=authoritativeParty;
  const previous=pilot.frame,received=performance.now();
  if(!previous||f.attemptId!==previous.attemptId||changed||f.phase!==previous.phase){
    pilot.visualTime=undefined;pilot.visualStep=undefined;
  }else if(f.time>previous.time){
    pilot.visualStep=f.time-previous.time;
  }
  if(!previous||f.attemptId!==previous.attemptId||f.floor!==previous.floor||f.phase!==previous.phase||f.step!==previous.step)
    pilot.lastStepAt=received;
  pilot.previousView=changed||f.phase!=='combat'||previous?.phase!=='combat'?null:pilot.view;
  // Ease over almost the full measured message interval, not half of a
  // fixed polling interval followed by a pause. Don't extrapolate after a stall.
  if(pilot.previousView&&f.step!==previous.step){
    const interval=Math.min(450,Math.max(160,received-pilot.lastFrameAt-16));
    pilot.motionSpan=pilot.motionSpan===undefined?interval:pilot.motionSpan*.65+interval*.35;
  }else if(!pilot.previousView)pilot.motionSpan=undefined;
  pilot.frame=f;pilot.view=projected.view;pilot.mapId=projected.mapId;pilot.lastFrameAt=received;
  if(changed){
    if(mapChanged){
      switchMap(pilot.mapId,{refresh:false});
      pilot.refreshMapHud=true;
    }
    else {renderer.animations.clear();renderer.previousFrame=null;}
    queueOwnerTowerSprites(pilot,towerEncounter(f.floor,f.mode,f.week),f.floor);
    if(f.phase==='ready')void startTowerWalk(pilot,f.characters,f.hall,'entry');
  }
  renderer.towerWarning=f.warning??null;
  renderer.towerGate=['cleared','complete'].includes(f.phase);
  renderTowerControls();
}
function renderOwnerTowerPilotControls(el){
  const p=towerPilotLive,f=p?.frame;if(!f)return;
  const signature=[f.floor,f.mode,f.phase,f.wave,f.waves,f.remaining,Math.ceil(f.timer??0),
    f.warning?.label,Math.ceil(f.warning?.remaining??0),p.stairWalk?.walk.kind,p.status,
    p.busy,p.reconnectNeeded,p.restartNeeded,mapTransition].join('|');
  if(el.dataset.pilotSignature===signature)return;
  el.dataset.pilotSignature=signature;
  el.dataset.phase=f.phase;
  el.dataset.walk=p.stairWalk?.walk.kind??'';
  el.querySelector('[data-tower-title]').textContent=(f.mode==='endless'?'Infinite Tower':'Challenger Tower')+' · Floor '+f.floor;
  el.querySelector('[data-tower-progress]').textContent='Wave '+(f.wave+1)+' / '+f.waves+(f.phase==='combat'?' · '+f.remaining+' left':'');
  const message=(p.stairWalk?.walk.kind==='entry'?'Your party is entering the chamber.':p.stairWalk?'The gate is open. Ascending to the next floor.':p.status)??(f.warning?.label?f.warning.label+' · '+Math.ceil(f.warning.remaining)+'s':
    ({ready:'Ready when your party is.',countdown:'Starting in '+Math.ceil(f.timer)+'s',warning:'Next wave in '+Math.ceil(f.timer)+'s',
      cleared:'Floor cleared. Choose Collect & continue to save the reward and climb.',wipe:'Party defeated. Leave the Tower, then use Revive or Recover on the roster.'}[f.phase]??''));
  const alert=el.querySelector('[data-tower-alert]');
  if(alert.textContent!==message)alert.textContent=message;
  alert.hidden=!message;
  const ready=el.querySelector('[data-tower-ready]'),next=el.querySelector('[data-tower-next]'),leave=el.querySelector('[data-tower-exit]');
  ready.hidden=f.phase!=='ready';next.hidden=f.phase!=='cleared';next.textContent='Collect & continue';
  ready.disabled=next.disabled=Boolean(p.busy||p.stairWalk||mapTransition||p.restartNeeded);
  const reconnect=el.querySelector('[data-tower-reconnect]');
  reconnect.hidden=!p.reconnectNeeded||Boolean(p.restartNeeded);
  reconnect.disabled=Boolean(p.busy);
  leave.textContent=p.restartNeeded?'Reload Tower':'Leave Tower';
  leave.disabled=Boolean(p.busy);
}
function finishOwnerTowerPilot(p){
  if(towerPilotLive!==p)return;
  towerPilotLive=null;p.saveChecker?.close();stopTowerWalk(p);renderer.towerWarning=null;renderer.towerGate=false;
  document.body.classList.remove('tower-fullscreen');$('tower-live-controls')?.remove();
  if(towerOwnsFullscreen&&document.fullscreenElement)void document.exitFullscreen().catch(()=>{towerOwnsFullscreen=false;});
  switchMap(p.previousMap);renderWorkspace();
}
async function ownerTowerPilotAction(action){
  const p=towerPilotLive;if(!p||p.busy||!p.owner()||!p.frame||(p.stairWalk&&action!=='leave'))return;
  if(p.restartNeeded){if(action==='leave')location.reload();return;}
  p.busy=true;p.status='Confirming with the Tower server…';renderTowerControls();
  try{
    if(action==='reconnect'){
      const r=await p.client.progress();
      if(!r.ok)throw Error('The Tower server is still unavailable. Try reconnecting again.');
      if(!r.frame){p.restartNeeded=true;p.status='The fight is no longer active. Reload to restore your confirmed save.';return;}
      p.client.markVisibilityChange();p.drawStopped=false;p.reconnectNeeded=false;p.failedFrames=0;p.nextPulse=0;p.lastStepAt=performance.now();
    }else if(action==='ready'){
      const r=await p.client.ready();if(!r.ok)throw Error(r.reason??'Could not ready the party.');
    }else if(action==='next'){
      // Do not download the whole save-validation graph behind the opening
      // stairs or battle. Only prepare it for a confirmed clear/collection.
      p.saveChecker?.warm();
      const receipt=await p.flow.settle();
      const paid=receipt.delivered?.length??0;
      toast(paid?'Tower reward saved to your cloud save.':'Tower floor saved.');
      await startTowerWalk(p,p.frame.characters,p.frame.hall,'ascent');
      if(towerPilotLive!==p||!p.owner())return;
      const f=await p.flow.next();if(f?.phase==='complete'){finishOwnerTowerPilot(p);return;}
    }else if(action==='leave'){
      if(p.frame.phase==='cleared'){p.saveChecker?.warm();await p.flow.settle();}
      await p.flow.leave();finishOwnerTowerPilot(p);return;
    }
    p.status=null;
  }catch(e){
    if(e.message==='no-active-tower'){
      const recovered=await p.client.progress().catch(()=>null);
      if(recovered?.ok&&recovered.frame){
        p.client.markVisibilityChange();p.lastStepAt=performance.now();
        p.status=recovered.frame.phase==='cleared'?'Recovered your clear. Choose Collect & continue.':'Reconnected to your saved Tower floor.';
      }else{
        p.restartNeeded=true;p.status='No saved Tower run was found. Reopen the last confirmed save to continue.';
      }
    }else p.status=e.name==='TimeoutError'?'Tower server took too long. Try again; confirmed rewards are safe.':e.message;
  }
  finally{p.busy=false;if(towerPilotLive===p)renderTowerControls();}
}
function drawOwnerTowerPilot(now){
  const p=towerPilotLive,wall=Math.max(0,(now-lastTime)/1000),elapsed=Math.min(wall,.25);lastTime=now;
  if((!p.frame||!p.view)||!p.owner()){accumulator=0;return;}
  tickTowerWalk(p,Math.min(wall,2.5));
  accumulator+=elapsed;
  // Only unrelated field actors are advanced locally during the rewarded run.
  if(!p.busy&&state.characters.some(c=>c.mapId&&!p.party.has(c.id))){
    const before=farmProgressKey(state);
    while(accumulator>=STEP){tick(state,STEP,{isolatedMap:p.mapId,isolatedIds:p.party});accumulator-=STEP;}
    if(farmProgressKey(state)!==before)noteCloudProgress();
  }else accumulator=0;
  const activeFrame=['countdown','warning','combat'].includes(p.frame.phase);
  if(activeFrame&&!p.busy&&!p.reconnectNeeded&&!p.restartNeeded&&now-(p.lastStepAt??now)>6500){
    p.reconnectNeeded=true;p.status='Battle progress stopped. Reconnect to resume the current floor.';
    renderTowerControls();
  }
  if(p.pulsing&&!p.busy&&now-p.pulseBegan>=1800&&!p.status){
    p.status='Waiting for the Tower connection…';renderTowerControls();
  }
  if(!p.busy&&!p.pulsing&&!p.restartNeeded&&!p.reconnectNeeded&&now>=p.nextPulse&&activeFrame){
    p.pulsing=true;p.pulseBegan=now;p.nextPulse=now+350;
    void p.client.pulse().then(r=>{
      if(towerPilotLive!==p||r?.paused)return;
      if(r?.ok||r?.conflict){if(!p.reconnectNeeded)p.status=null;p.failedFrames=0;}
      else if(r?.reason==='no-active-tower'){
        p.restartNeeded=true;p.status='The Tower session ended. Reopen the last confirmed save to continue.';
      }else{
        p.failedFrames=(p.failedFrames??0)+1;
        if(p.failedFrames>=3)p.reconnectNeeded=true;
        if(p.reconnectNeeded)p.status='The battle stopped responding. Reconnect to resume from the server.';
        else p.status='Waiting for the Tower server…';
      }
      renderTowerControls();
    }).catch(()=>{
      if(towerPilotLive===p){
        p.failedFrames=(p.failedFrames??0)+1;
        if(p.failedFrames>=3)p.reconnectNeeded=true;
        p.status=p.reconnectNeeded?'The battle stopped responding. Reconnect to resume from the server.':'Waiting for the Tower server…';
        renderTowerControls();
      }
    }).finally(()=>{p.pulsing=false;});
  }
  if(!p.drawStopped&&(p.drawAt===undefined||now>=p.drawAt)){
    // Carry the remainder at high refresh rates instead of rounding every
    // frame up to another display tick. Don't render missed frames on resume.
    const drawPeriod=1000/30;
    p.drawAt=(p.drawAt===undefined||now-p.drawAt>drawPeriod?now:p.drawAt)+drawPeriod;
    try{
      const frameAge=Math.max(0,(now-(p.lastFrameAt??now))/1000);
      const done=p.frame.phase==='cleared'||p.frame.phase==='wipe';
      const presentation=towerPilotPresentation(p.view,p.previousView,p.mapId,
        {blend:frameAge*1000/(p.motionSpan??330),clearAge:done?frameAge:0});
      // Tower interpolation already supplies positions; the field interpolator
      // would build a map for each render here without ever being able to use it.
      const visual=done?null:towerVisualFrameTime(p.view.time,p.visualTime,frameAge,p.visualStep);
      if(visual)p.visualTime=visual.time;
      renderer.draw({...presentation,towerMotionTime:now/1000},selected,hovered,
        visual?.remainder??0,null,elapsed);
      if(!mapTransition&&p.audioView!==p.view){p.audioView=p.view;combatAudio.observe(p.view,renderer.mapId);}
      if(now-lastMinimap>=220){renderer.drawMinimap($('minimap'),p.view,selected);lastMinimap=now;}
    }catch(error){
      console.error('Tower presentation stopped',error);
      p.drawStopped=true;p.reconnectNeeded=true;
      p.status='Tower display stopped. Reconnect to recover the battle.';
      renderTowerControls();
    }
  }
  revealTowerRoom(now);
  if(p.refreshMapHud&&!mapTransition&&!p.stairWalk){
    p.refreshMapHud=false;
    // Allow entry stairs and controls to finish before laying out the entire
    // field sidebar and rebuilding its cards. Skip callbacks for closed rooms.
    const mapId=p.mapId;
    requestAnimationFrame(()=>{
      if(towerPilotLive===p&&p.mapId===mapId&&p.owner())renderUI();
    });
  }
}
function revealTowerRoom(now){
  if(!mapTransition||!MAPS[mapTransition]?.towerInstance)return;
  const scene=renderer.fieldArt.current;
  if(now<towerArtDeadline&&(scene?.id!==mapTransition||scene.status==='loading'))return;
  setMapTransition(null);void mapMusic?.showMap(renderer.mapId);renderTowerControls();
}
function warmSelectedTowerFloor(){
  const p=towerPilotLobby,floor=Number($('tower-start-floor')?.value),mode=$('tower-mode')?.value;
  if(!p||!Number.isSafeInteger(floor)||floor<1)return;
  queueOwnerTowerSprites(p,towerEncounter(floor,mode,towerWeek(Date.now())),floor);
}
function queueOwnerTowerSprites(pilot,encounter,floor){
  // Keep one first-wave decode in flight, even if the lobby selection changes
  // or the player enters before the warm-up finishes. Never block entry.
  const kinds=[...new Set(encounter.waves[0].map(unit=>MONSTERS[unit.kind].sprite))];
  pilot.spriteWarm={floor,mode:encounter.mode,kinds};
  pumpOwnerTowerSprites(pilot);
}
function pumpOwnerTowerSprites(pilot){
  if(pilot.spriteWarmInFlight||!pilot.spriteWarm?.kinds.length)return;
  pilot.spriteWarmInFlight=true;
  const relevant=plan=>(towerPilotLobby===pilot&&modal.open&&$('tower-mode')?.value===plan.mode&&
    Number($('tower-start-floor')?.value)===plan.floor)||(towerPilotLive===pilot&&pilot.frame?.floor===plan.floor&&pilot.frame.phase!=='combat');
  const loadNext=async()=>{
    try{
      const plan=pilot.spriteWarm;
      if(!relevant(plan)||document.hidden)return;
      const id=plan.kinds.shift();
      if(!id)return;
      const {atlas}=await sprites.loadTowerMonster(id);
      if(typeof atlas.decode==='function')await atlas.decode();
    }catch{/* Renderer retains its on-demand fallback. */}
    finally{
      pilot.spriteWarmInFlight=false;
      if(!document.hidden&&relevant(pilot.spriteWarm))pumpOwnerTowerSprites(pilot);
    }
  };
  if(globalThis.requestIdleCallback)requestIdleCallback(loadNext,{timeout:900});
  else setTimeout(loadNext,90);
}
function loadTowerSprites(fight){
  const kinds=new Set(fight.run.encounter.waves.flat().map(unit=>MONSTERS[unit.kind].sprite));
  for(const id of kinds)void sprites.loadTowerMonster(id).catch(e=>console.error('Tower monster sprite',e));
}
function mountTowerControls(){
  const bar=document.createElement('section');
  bar.id='tower-live-controls';
  bar.className='tower-live-controls';
  bar.setAttribute('aria-label','Tower controls');
  bar.innerHTML=`<header><span class="tower-control-kicker">CHALLENGER TRIAL</span><strong data-tower-title></strong></header>
    <div class="tower-control-status"><p data-tower-progress></p><p data-tower-alert role="status" aria-atomic="true"></p></div>
    <div class="tower-live-actions">
      <div class="tower-primary-actions"><button data-tower-ready>Ready</button><button data-tower-next hidden>Next floor</button><button data-tower-reconnect hidden>Reconnect</button></div>
      <div class="tower-secondary-actions"><button data-tower-fullscreen aria-pressed="false">Full screen</button><button data-tower-exit>Leave Tower</button></div>
    </div>`;
  $('battlefield').closest('.battlefield').append(bar);
}
function renderTowerControls(){
  const el=$('tower-live-controls');if(!el||(!towerLive&&!towerPilotLive))return;
  if(towerPilotLive){renderOwnerTowerPilotControls(el);return;}
  const run=towerLive.fight.run,warning=towerLive.fight.bossPattern?.warning;
  const marked=warning&&['stack','pursuit'].includes(warning.type)?state.characters.find(c=>c.id===warning.targetId)?.name:null;
  const remaining=run.remaining.length,waves=run.encounter.waves.length;
  const sig=[run.floor,run.phase,run.wave,remaining,Math.ceil(run.timer),warning?.type,marked,Math.ceil(warning?.remaining??0),towerLive.stairWalk?.walk.kind].join('|');
  if(el.dataset.signature===sig)return;el.dataset.signature=sig;
  el.dataset.phase=run.phase;
  el.dataset.walk=towerLive.stairWalk?.walk.kind??'';
  el.querySelector('[data-tower-title]').textContent=`${run.mode==='endless'?'Infinite Tower':'Challenger Tower'} · Floor ${run.floor}`;
  const progress=run.phase==='combat'
    ? `In combat · Wave ${run.wave+1}/${waves} · ${remaining} ${remaining===1?'enemy':'enemies'} left`
    : `Wave ${run.wave+1}/${waves} · ${run.encounter.rank==='mvp'?'MVP floor':run.encounter.rank==='mini'?'Miniboss floor':'Regular floor'}`;
  el.querySelector('[data-tower-progress]').textContent=progress;
  const phaseText={ready:'Ready when your party is.',countdown:`Starting in ${Math.ceil(run.timer)}s`,warning:`Next wave in ${Math.ceil(run.timer)}s`,combat:'',cleared:'Floor cleared. The way is open.',complete:'Tower complete. Return to the field when ready.',wipe:'Party defeated. Leave the Tower, then use Revive or Recover on the roster.',leave:''};
  const alert=el.querySelector('[data-tower-alert]');
  const walk=towerLive.stairWalk?.walk.kind;
  const message=walk?(walk==='entry'?'Your party is entering the chamber.':'The gate is open. Ascending to the next floor.'):warning?`${warning.label}${marked?` · ${marked}`:''} · ${Math.ceil(warning.remaining)}s`:(phaseText[run.phase]??'');
  if(alert.textContent!==message)alert.textContent=message;
  alert.hidden=!message;
  const ready=el.querySelector('[data-tower-ready]'),next=el.querySelector('[data-tower-next]'),leave=el.querySelector('[data-tower-exit]');
  const active=document.activeElement;
  ready.hidden=run.phase!=='ready';next.hidden=run.phase!=='cleared';
  ready.disabled=next.disabled=Boolean(walk||mapTransition);
  if((active===ready&&ready.hidden)||(active===next&&next.hidden))leave.focus({preventScroll:true});
}
function syncTowerFullscreen(){
  const active=Boolean((towerLive||towerPilotLive)&&towerOwnsFullscreen&&document.fullscreenElement===document.documentElement);
  document.body.classList.toggle('tower-fullscreen',active);
  if(!active&&!document.fullscreenElement)towerOwnsFullscreen=false;
  const control=$('tower-live-controls')?.querySelector('[data-tower-fullscreen]');
  if(control){control.textContent=active?'Exit full screen':'Full screen';control.setAttribute('aria-pressed',String(active));}
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if((towerLive||towerPilotLive)&&renderer){renderer.resize();renderer.fit();}
  }));
}
document.addEventListener('fullscreenchange',()=>{if(towerLive||towerPilotLive||towerOwnsFullscreen)syncTowerFullscreen();});
async function toggleTowerFullscreen(){
  if((!towerLive&&!towerPilotLive)||!matchMedia('(min-width:921px)').matches)return;
  if(towerOwnsFullscreen&&document.fullscreenElement){await document.exitFullscreen().catch(()=>{});return;}
  if(document.fullscreenElement||!document.fullscreenEnabled||!document.documentElement.requestFullscreen){
    toast('Browser full screen is not available here.');return;
  }
  const session=towerLive??towerPilotLive;towerOwnsFullscreen=true;
  try{
    await document.documentElement.requestFullscreen();
    if((towerLive??towerPilotLive)!==session){await document.exitFullscreen().catch(()=>{});}
    else syncTowerFullscreen();
  }catch{towerOwnsFullscreen=false;syncTowerFullscreen();toast('Browser full screen is not available here.');}
}
function finishLiveTower(returnToPrevious=true){
  if(!towerLive)return;
  const session=towerLive; towerLive=null;stopTowerWalk(session);renderer.towerWarning=null;renderer.towerGate=false;
  document.body.classList.remove('tower-fullscreen');
  if(towerOwnsFullscreen&&document.fullscreenElement)void document.exitFullscreen().catch(()=>{towerOwnsFullscreen=false;});

  endLiveTower(session);$('tower-live-controls')?.remove();
  if(returnToPrevious&&renderer.mapId===session.fight.mapId)switchMap(session.previousMap);
  if(writable&&!document.hidden)persist();
}
function launchTowerPractice() {
  if(towerLive||towerPilotLive||pilotEntryPending||!ready||!writable||settling||resumeJob||resumeRetry||tabAway.pending||soloActive||releaseSaving||leaveSaving||fieldAwardFreeze||cardCommitPending||cardCommitNeedsReload||gmGrantBusy||document.hidden){error('Tower entry is unavailable right now.');return;}
  const ids=[...modal.querySelectorAll('[data-tower-character]:checked')].map(el=>el.value);
  const chosen=state.characters.filter(c=>ids.includes(c.id)&&c.hp>0&&c.status!=='down'&&c.order!=='retreat');
  if(!chosen.length||chosen.length>5||chosen.length!==ids.length){$('tower-practice-error').textContent='Select one to five available adventurers.';return;}
  if(towerPilotLobby){void launchOwnerTowerPilot(towerPilotLobby,ids);return;}
  try {
    const previousMap=renderer.mapId,week=towerWeek(Date.now()),floor=Number($('tower-start-floor').value),mode=$('tower-mode').value;
    const session=beginLiveTower(state,{party:ids,floor,week,mode,bossHpMultiplier:'template',floorTemplate:true});
    session.previousMap=previousMap;towerLive=session;selected=new Set(ids);
    mountTowerControls();closeModal();loadTowerSprites(session.fight);switchMap(session.fight.mapId);void startTowerWalk(session,chosen,session.fight.run.encounter.hall,'entry');renderTowerControls();persist();
  } catch(e){$('tower-practice-error').textContent=e.message;}
}
// Shared visual frame for the Camp stations. The active redesign keeps the bag,
// forge and merchant focused on their controls; other stations use a compact summary.
function campJournal(station, name, copy, icon, counts, body) {
  if(['bag','forge','merchant'].includes(station))return `<div class="camp-station camp-station--${esc(station)} redesign-station"><div class="camp-station-body">${body}</div></div>`;
  return `<div class="camp-station camp-station--${esc(station)} redesign-station"><header class="redesign-summary">
    <div class="redesign-emblem">${icon?`<img src="${esc(icon)}" alt="" width="44" height="44">`:''}</div>
    <div><h3>${esc(name)}</h3><p>${esc(copy)}</p></div><dl>${counts.map(([label,value,key])=>`<div><dt>${esc(label)}</dt><dd${key?` data-camp-count="${esc(key)}"`:''}>${esc(value)}</dd></div>`).join('')}</dl>
    </header><div class="camp-station-body">${body}</div></div>`;
}
function campDeskHeading(code, name, note='') {
  return `<header class="camp-desk-heading"><span class="camp-stamp">${esc(code)}</span><div><h3>${esc(name)}</h3>${note ? `<p>${esc(note)}</p>` : ''}</div></header>`;
}
// Native disclosure supports hover summaries, keyboard, and touch without
// registering new transaction handlers or attaching tooltips to disabled actions.
function itemPreview(name, icon, summary, notes=[]) {
  const visibleNotes=notes.filter(Boolean);
  return `<details class="item-preview"><summary title="${esc(visibleNotes[0] || summary || name)}">
    ${icon ? `<img class="item-preview-icon" src="${esc(icon)}" alt="" width="34" height="34" loading="lazy">` : '<span class="item-preview-empty" aria-hidden="true">◇</span>'}
    <span class="item-preview-caption"><strong>${esc(name)}</strong>${summary ? `<small>${esc(summary)}</small>` : ''}</span>
    <span class="item-preview-chevron" aria-hidden="true">›</span></summary>
    <div class="item-preview-notes">${(visibleNotes.length ? visibleNotes : [summary || name]).map(line => `<p>${esc(line)}</p>`).join('')}</div></details>`;
}
function relicPreviewIcon(id) {
  // The regional insignias are original game items with matching artwork selected from the supplied sheets.
  if (Object.hasOwn(FORGE, id) && id.endsWith('_emblem')) {
    return `/assets/camp-icons/insignias/${id.replace(/_emblem$/, '')}.webp`;
  }
  const icons={training:1101,dune:2605,reliquary:2679,sanctuary:2754};
  return gearIconPath({roId:icons[id] ?? 28356});
}
function katarPowerText(item, rank) {
  return item?.kind==='Katar' ? '+'+katarHandlingPercent(item,rank).toFixed(1).replace(/\.0$/,'')+'%' : '';
}
function equipmentPreviewNotes(instance, status) {
  const item=GEAR_ITEMS[instance.itemId];
  if (!item) return [status];
  const inlaid=(instance.cards || []).map((id,index)=>CARDS[id] ? cardSocketLabel(id,instance.cardStars?.[index] || 0) : '').filter(Boolean);
  return [gearBaseDetails(item), gearAffixText(instance),
    item.kind==='Katar' ? `Katar handling: ${katarPowerText(item,instance.refine)} physical ATK while equipped.` : '',
    inlaid.length ? `Socketed: ${inlaid.join(', ')}` : '',
    item.refineable ? `Refinement: +${instance.refine || 0}${instance.refine >= 20 ? ' (maximum)' : ''}` : 'Not refinable',status];
}
const stationPageSize = 8;
let merchantMode = 'buy', tradeQuery = '', tradeSlot = '', tradePage = 0, tradeUid = '', tradeConfirmUid = '', rackItem = '', bagPage = 0, bagStation = 'equipment', bagInspectUid = '';
let tradeBulk = true, tradeAvailability = 'sellable', tradeReview = null;
const tradeSelection = new Set();
function resetBulkSale() { tradeSelection.clear(); tradeReview = null; }
let bagRecipientId="";
let forgeResult=null, forgeLockUntil=0;
function stationPage(rows, requested, key) {
  const pages=Math.max(1,Math.ceil(rows.length/stationPageSize));
  const page=Math.max(0,Math.min(requested,pages-1));
  const start=page*stationPageSize;
  return {page,rows:rows.slice(start,start+stationPageSize),
    controls:`<nav class="station-pages" aria-label="Item pages"><button type="button" data-station-page="${key}" data-page="${page-1}" ${page===0?'disabled':''}>Previous</button><span>${rows.length ? `${start+1}–${Math.min(start+stationPageSize,rows.length)} of ${number(rows.length)}` : 'No items'}</span><button type="button" data-station-page="${key}" data-page="${page+1}" ${page+1>=pages?'disabled':''}>Next</button></nav>`};
}
function stationPreview(title, icon, notes, extra = '') {
  return `<div class="station-preview-heading">${icon ? `<img src="${esc(icon)}" alt="" width="29" height="29">` : ''}<strong>${esc(title)}</strong></div>
    <div class="station-preview-notes">${notes.filter(Boolean).map(note=>`<p>${esc(note)}</p>`).join('')}${extra}</div>`;
}
function revealStationPreview(id, content, chosen, selector) {
  html(id,content);
  for (const button of modal.querySelectorAll(selector)) button.setAttribute('aria-pressed',String(button===chosen));
  const layout=chosen.closest('[data-inspection-layout]');
  if(layout){
    layout.dataset.inspecting='true';
    if(window.matchMedia('(max-width:760px)').matches){
      $('modal-body').dataset.inspectScroll=String($('modal-body').scrollTop);
      $('modal-body').scrollTop=0;
      layout.querySelector('[data-inspect-back]').focus({preventScroll:true});
      animateHubSection(layout);
    }
  }else if (window.matchMedia('(max-width:680px)').matches) $(id)?.scrollIntoView({block:'nearest'});
}
let merchantCounter='equipment';
function shopRackPreview(key) {
  const item=GEAR_ITEMS[key];
  if (!item) return stationPreview('Item details',null,['Select a piece of equipment to compare before buying.']);
  const price=shopPrice(key), fit=state.characters.filter(c=>!c.mapId&&canEquipGear(c.job,key,c.level));
  const recipient=selectedCharacters().find(c=>fit.includes(c))??fit[0]??selectedCharacters()[0]??state.characters[0];
  const worn=recipient?.gear?.[preferredSlotForCharacter(recipient,item)], wornBase=worn&&GEAR_ITEMS[worn.itemId];
  const compare=`<section class="inspect-worn"><strong>Equipped by ${esc(recipient?.name??'your adventurer')}</strong><p>${wornBase?esc(gearInstanceTitle(worn)):'Nothing in this slot'}</p>${wornBase?`<p>${esc(gearBaseDetails(wornBase))}</p><p>${esc(gearAffixText(worn))}</p>`:''}</section>`;
  const purchase=`<button type="button" class="primary redesign-buy" data-shop-buy="${esc(key)}" ${fit.length&&state.inventory.zeny>=price?'':'disabled'}>Buy · ${shopPriceLabel(key)}</button>`;
  return stationPreview(item.name,gearIconPath(item),[
    gearBaseDetails(item).replace(/ · Buy [^·]+(?= · |$)/,''),
    `Price: ${number(price)} Zeny · ${fit.length ? `Fits at camp: ${fit.map(c=>c.name).join(', ')}` : 'No eligible adventurer at camp.'}`,
    state.inventory.zeny < price ? `Need ${number(price-state.inventory.zeny)} more Zeny.` : ''
  ],gearSetLines(item)+compare+purchase);
}
function tradeInMatches() {
  const stock = state.inventory.gearItems || [];
  const terms = tradeQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const worn = equippedGearIds(state), protection = new Map();
  const filtered = stock.filter(instance => {
    const item = GEAR_ITEMS[instance.itemId];
    if (!item || (tradeSlot && item.slot !== tradeSlot)) return false;
    const reason = bulkGearProtection(instance, worn);
    protection.set(instance.uid, reason);
    if (tradeBulk && ((tradeAvailability === 'sellable' && reason) || (tradeAvailability === 'protected' && !reason))) return false;
    const cards = (instance.cards || []).map(card => CARDS[card]?.name || '').join(' ');
    const text = `${gearInstanceTitle(instance)} ${item.kind} ${GEAR_SLOTS[item.slot] || item.slot} ${cards} ${reason}`.toLowerCase();
    return terms.every(term => text.includes(term));
  });
  return {stock,filtered,protection};
}
function bulkSaleToolbar(filtered,protection) {
  const selectables = filtered.filter(item => !protection.get(item.uid));
  const allSelected = selectables.length > 0 && selectables.every(item => tradeSelection.has(item.uid));
  const quote = tradeSelection.size ? quoteBulkGearSale(state,[...tradeSelection],sellPrice) : null;
  return `<section class="camp-bulk-toolbar" aria-label="Bulk sale controls">
    <div class="camp-bulk-toolbar-top"><p role="status"><strong>${number(tradeSelection.size)} selected</strong><span>${quote?.error?'Review selection':number(quote?.total||0)+' Zeny'}</span></p>
      <div class="detail-actions"><button type="button" data-trade-bulk="all" ${allSelected||!selectables.length||tradeReview?'disabled':''}>Select all matching (${number(selectables.length)})</button>
      <button type="button" data-trade-bulk="clear" ${!tradeSelection.size?'disabled':''}>Clear selection</button></div></div>
    ${tradeReview?`<div class="camp-bulk-confirm" role="group" aria-label="Confirm bulk sale"><p><strong>Sell ${number(tradeReview.uids.length)} items for ${number(tradeReview.total)} Zeny?</strong><br>Sold equipment is permanently removed.</p>
      <div class="detail-actions"><button type="button" class="primary danger-button" data-trade-bulk="confirm">Confirm bulk sale</button><button type="button" data-trade-bulk="cancel">Cancel</button></div></div>`:
      `<div class="detail-actions"><button type="button" class="primary" data-trade-bulk="review" ${!quote||quote.error?'disabled':''}>Review sale</button><small>${quote?.error?esc(quote.error):'Select all matching covers every page. Equipped, locked, refined, carded, enchanted and boss-set gear is skipped.'}</small></div>`}
    </section>`;
}
function tradeInResults() {
  const {stock,filtered,protection} = tradeInMatches();
  const paged = stationPage(filtered, tradePage, 'trade');
  tradePage = paged.page;
  if (!filtered.some(instance => instance.uid === tradeUid)) { tradeUid = ''; tradeConfirmUid = ''; }
  const selected = stock.find(instance => instance.uid === tradeUid);
  const rows = paged.rows.map(instance => {
    const item = GEAR_ITEMS[instance.itemId], price = sellPrice(instance.itemId), icon = gearIconPath(item), uid = esc(instance.uid);
    const reason = protection.get(instance.uid);
    const inspect = `<button type="button" class="station-item-select camp-trade-item" data-trade-inspect="${uid}" aria-pressed="${instance.uid === tradeUid}">
      ${icon ? `<img src="${esc(icon)}" alt="" width="30" height="30" loading="lazy">` : ''}
      <span><strong>${esc(gearInstanceTitle(instance))}</strong><small>${number(price)}z${reason ? ' · '+esc(reason) : ''}</small></span>
      </button>`;
    if (!tradeBulk) return inspect;
    return `<div class="camp-bulk-row"><label class="camp-bulk-check"><input type="checkbox" data-trade-check="${uid}" aria-label="${esc(gearInstanceTitle(instance))}${reason?' · '+esc(reason):''}" ${tradeSelection.has(instance.uid)?'checked':''} ${reason||tradeReview?'disabled':''}></label>${inspect}</div>`;
  }).join('');
  return `${tradeBulk?`<div id="trade-bulk-tools">${bulkSaleToolbar(filtered,protection)}</div>`:''}
    <div class="camp-trade-list">${rows || `<p class="tiny muted">${stock.length ? 'No unworn equipment matches these filters.' : 'No unworn equipment in your Personal Bag.'}</p>`}${paged.controls}</div>
    <aside id="trade-in-preview" class="station-item-preview" aria-label="Selected equipment details">${tradeInPreview(selected)}</aside>`;
}
function tradeInPreview(instance) {
  if (!instance) return stationPreview('Item details', null, ['Select an unworn item to see its stats and sale price.']);
  const item = GEAR_ITEMS[instance.itemId], price = sellPrice(instance.itemId);
  const risky = gearSaleNeedsConfirmation(instance), confirming = tradeConfirmUid === instance.uid && risky;
  const uid = esc(instance.uid);
  const warning = [(instance.cards || []).some(Boolean) ? 'Socketed cards will be destroyed, not returned to your bag.' : '',
    instance.refine > 0 ? 'Refinement will be lost.' : '', instance.affixes?.length ? 'This item has an inactive old roll. Selling removes the item itself.' : ''].filter(Boolean).join(' ');
  const locked = gearSaleLocked(instance);
  const protection = bulkGearProtection(instance,equippedGearIds(state));
  const lockControl = `<button type="button" data-trade-lock="${uid}" title="Prevent merchant sales without affecting equipping or refining" aria-pressed="${locked}">${locked?'Unlock equipment':'Lock equipment'}</button>`;
  const setNote=bossSetProtectionNote(item);
  const notes=equipmentPreviewNotes(instance,setNote||`Seller receives ${number(price)} Zeny.`);
  if(instance.enchant)return stationPreview(gearInstanceTitle(instance),gearIconPath(item),notes,'<p class="tiny muted">Items with Forge enchant history cannot be sold yet.</p>');
  if (tradeBulk || locked || protection === 'Equipped' || protection === 'Boss set') return stationPreview(gearInstanceTitle(instance), gearIconPath(item), notes,
    `<p class="tiny muted">${protection?'Protected: '+esc(protection):'Eligible for bulk sale.'}</p><div class="detail-actions">${lockControl}</div>`);
  return stationPreview(gearInstanceTitle(instance), gearIconPath(item), notes,
    `${risky ? `<p class="camp-trade-warning">${esc(warning)}</p>` : ''}
     <div class="detail-actions">${confirming
       ? `<button type="button" class="primary" data-gear-sell="${uid}" data-trade-confirm="true">Confirm sale · ${number(price)}z</button><button type="button" data-trade-cancel>Cancel</button>`
       : `<button type="button" class="primary" data-gear-sell="${uid}">${risky ? 'Review sale' : 'Sell'} · ${number(price)}z</button>`}${lockControl}</div>`);
}
let autoSaleDraft=null,autoSaleReview=null;
const gearAutoSlotLabel=id=>gearSlotLabel(GEAR_ITEMS[id].slot);
function visibleAutoSaleIds(){
  const q=autoSaleDraft?.query.trim().toLowerCase()??'';
  return AUTO_SALE_IDS.filter(id=>isAutoSaleItem(id)&&(!autoSaleDraft?.slot||GEAR_ITEMS[id].slot===autoSaleDraft.slot)&&(!q||`${GEAR_ITEMS[id].name} ${GEAR_ITEMS[id].kind??''} ${gearAutoSlotLabel(id)}`.toLowerCase().includes(q))).sort((a,b)=>GEAR_ITEMS[a].name.localeCompare(GEAR_ITEMS[b].name));
}
function autoSaleChoices(){
  const shown=visibleAutoSaleIds();
  return `<p class="tiny muted" role="status">${autoSaleDraft.ids.size} chosen · ${shown.length} shown</p><div class="camp-trade-modes"><button type="button" data-gear-auto="select-shown" ${shown.length?'':'disabled'}>Select shown</button><button type="button" data-gear-auto="clear-shown" ${shown.some(id=>autoSaleDraft.ids.has(id))?'':'disabled'}>Clear shown</button></div><div class="camp-auto-sale-grid">${shown.length?shown.map(id=>`<label><input type="checkbox" data-auto-sale-item="${id}" ${autoSaleDraft.ids.has(id)?'checked':''}><span><strong>${esc(GEAR_ITEMS[id].name)}</strong><small>${esc(gearAutoSlotLabel(id))} · ${number(sellPrice(id))} Zeny</small></span></label>`).join(''):'<p>No equipment matches.</p>'}</div>`;
}
const autoSaleScope='Only new plain, matching common equipment from normal field mobs. Existing gear, Armory pieces, boss sets, locked gear, and crafted or enhanced items stay protected.';
function autoSaleDesk() {
  const rule=state.inventory.autoSale;
  const needsReview=rule?.entries.some(([id,price])=>price!==sellPrice(id));
  if (!autoSaleDraft) return `<div class="camp-trade-modes"><button type="button" data-gear-auto="edit">Auto-sell: ${needsReview?'Review prices':rule?'On':'Off'}</button>${needsReview?'<small>Items with a new price stay in your bag until you confirm.</small>':''}</div>`;
  if (autoSaleReview!==null) {
    const review=autoSaleReview.rule;
    return `<section class="camp-panel" aria-label="Review auto-sell" data-auto-sell-review><h4>Review auto-sell</h4><p>${autoSaleScope}</p>${review?`<p>Plain drops only. Zeny per future item:</p><ul>${review.entries.map(([id,price])=>`<li>${esc(GEAR_ITEMS[id].name)}: ${number(price)} Zeny</li>`).join('')}</ul>`:'<p>Turn off auto-sell.</p>'}
      <div class="camp-trade-modes"><button type="button" data-gear-auto="back">Back</button><button type="button" class="primary" data-gear-auto="confirm">Confirm ${review?'auto-sell rules':'turn off'}</button></div></section>`;
  }
  return `<section class="camp-panel" aria-label="Auto-sell settings" data-auto-sell-settings><h4>Auto-sell future drops</h4><p>${autoSaleScope}</p>
    <div class="camp-trade-filters"><label class="trade-search">Filter names<input id="auto-sale-query" type="search" maxlength="90" value="${esc(autoSaleDraft.query)}"></label>
    <label class="trade-search">Equipment slot<select id="auto-sale-slot"><option value="">All slots</option>${Object.entries(GEAR_SLOTS).map(([id,label])=>`<option value="${id}" ${autoSaleDraft.slot===id?'selected':''}>${esc(label)}</option>`).join('')}</select></label>
    </div>
    <fieldset><legend>Choose equipment for future drops</legend><div id="auto-sale-matches">${autoSaleChoices()}</div></fieldset>
    <div class="camp-trade-modes"><button type="button" data-gear-auto="cancel">Cancel</button><button type="button" data-gear-auto="review">Review rules</button>${rule?'<button type="button" data-gear-auto="off">Turn off</button>':''}</div></section>`;
}
let materialAutoDraft=null,materialAutoReview=null;
const materialAutoScope='Only future drops from normal field mobs. Your existing stock, crafting ingredients, ores, potions and other protected items aren’t sold.';
function materialAutoName(id){return id.replaceAll('_',' ');}
function materialAutoDesk(){
  const rule=state.inventory.materialAutoSale;
  if(!materialAutoDraft) return `<div class="camp-trade-modes"><button type="button" data-material-auto="edit">Material auto-sell: ${rule?'On':'Off'}</button></div>`;
  if(materialAutoReview!==null) {
    const review=materialAutoReview.rule;
    return `<section class="camp-panel" aria-label="Review material auto-sell"><h4>Review material auto-sell</h4><p>${materialAutoScope}</p>${review?`<ul>${review.entries.map(([id,price,keep])=>`<li>${esc(materialAutoName(id))}: ${number(price)} Zeny each · Keep ${number(keep)}</li>`).join('')}</ul>`:'<p>Turn off material auto-sell.</p>'}
      <div class="camp-trade-modes"><button type="button" data-material-auto="back">Back</button><button type="button" class="primary" data-material-auto="confirm">Confirm ${review?'material rules':'turn off'}</button></div></section>`;
  }
  return `<section class="camp-panel" aria-label="Material auto-sell settings"><h4>Auto-sell future material drops</h4><p>${materialAutoScope} The keep amount applies to each selected material.</p>
    <label class="trade-search">Keep at least<input type="number" min="0" max="${AUTO_MATERIAL_MAX_KEEP}" step="1" data-material-keep value="${esc(materialAutoDraft.keep)}"></label>
    <fieldset><legend>Choose materials</legend><div class="camp-trade-filters">${AUTO_MATERIAL_IDS.filter(autoMaterialUnitPrice).map(id=>`<label><input type="checkbox" data-material-item="${esc(id)}" ${materialAutoDraft.ids.has(id)?'checked':''}> ${esc(materialAutoName(id))} · ${number(autoMaterialUnitPrice(id))} Zeny</label>`).join('')}</div></fieldset>
    <div class="camp-trade-modes"><button type="button" data-material-auto="cancel">Cancel</button><button type="button" data-material-auto="review">Review material rules</button>${rule?'<button type="button" data-material-auto="off">Turn off material auto-sell</button>':''}</div></section>`;
}
function tradeInDesk() {
  const slots = Object.entries(GEAR_SLOTS).filter(([slot]) => (state.inventory.gearItems || []).some(v => GEAR_ITEMS[v.itemId]?.slot === slot));
  if (tradeSlot && !slots.some(([slot]) => slot === tradeSlot)) tradeSlot = '';
  return `<section class="camp-panel shop-sellback" aria-label="Sell unworn gear">
    ${campDeskHeading('01', 'Trade-in desk', `Sell unworn gear from the Personal Bag. Higher-priced ordinary gear sells for less than half its shop price. Equipped items cannot be sold.`)}
    <p class="tiny muted">Select one or more items, then review the sale. Protected gear stays in the bag.</p>
    ${bagPickupLimitReason(state)?`<p role="status">${BAG_CAPACITY_MESSAGE}</p>`:''}
    <div class="camp-trade-filters"><label class="trade-search">Search gear<input id="trade-in-query" type="search" placeholder="Name, slot or card" maxlength="90" value="${esc(tradeQuery)}"></label>
    <label class="trade-search">Equipment slot<select id="trade-in-slot"><option value="">All slots</option>${slots.map(([slot,label]) => `<option value="${esc(slot)}" ${slot === tradeSlot ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label>
    ${tradeBulk?`<label class="trade-search">Protection<select id="trade-in-availability"><option value="">All gear</option><option value="sellable" ${tradeAvailability==='sellable'?'selected':''}>Can bulk sell</option><option value="protected" ${tradeAvailability==='protected'?'selected':''}>Protected</option></select></label>`:''}</div>
    <div id="trade-in-results" class="camp-trade-results">${tradeInResults()}</div>
    <div class="camp-auto-sale-settings"><h4>Automatic sales</h4>${autoSaleDesk()}${materialAutoDesk()}</div></section>`;
}
function provisionIcon(product) {
  const icon=product.roIconId?`/assets/provision-icons/${product.roIconId}.png`:supplyIconPath(product.roId);
  return icon?`<img class="provision-icon" src="${esc(icon)}" alt="" width="24" height="24" loading="lazy">`:'';
}
function provisionDescription(product) {
  if(product.effect==='hp'||product.effect==='sp'){
    const name=product.effect.toUpperCase();
    return product.fraction?`Restores ${name}: ${product.amount} or ${Math.round(product.fraction*100)}% of max, whichever is higher.`:`Restores ${product.amount} ${name}.`;
  }
  if(product.effect==='move')return '25% movement speed for 5 min.';
  if(product.effect==='haste')return '12% shorter basic attack delay for 5 min, subject to the ASPD cap.';
  return `Changes neutral basic attacks to ${product.element} for 3 min.`;
}
function supplyCounter() {
  const row=([id,product])=>`<article class="provision-row" data-provision-row="${id}">
    ${provisionIcon(product)}<div><strong>${product.name}</strong><small>${provisionDescription(product)}</small><small>${number(supplyStock(state.inventory,id))} in shared stock · ${number(product.price)}z each</small></div>
    <div class="provision-actions"><label><span class="sr-only">Quantity for ${product.name}</span><input data-provision-qty type="number" inputmode="numeric" min="1" max="1000" value="1"></label><button type="button" data-provision-shop="${id}" ${state.inventory.zeny<product.price?'disabled':''}>Buy</button></div></article>`;
  const groups=[['HP & SP potions', entries=>POTION_IDS.includes(entries[0])],['Field boosts',entries=>!POTION_IDS.includes(entries[0])]];
  return `<div class="provision-stock"><p class="tiny muted">HP and SP potions, including Blue Potions, must be packed at camp before auto-use. Existing stock stays in your bag.</p>${groups.map(([label,include])=>`<section class="shop-band"><h3>${label}</h3>${Object.entries(SUPPLY_CATALOG).filter(include).map(row).join('')}</section>`).join('')}<button type="button" data-provision-travel>Manage travel supply</button></div>`;
}
let selectedTravelSupply = 'red_potion';
function travelSupplies(c) {
  if(!c)return '<p>Choose an adventurer.</p>';
  const ready=!c.mapId&&c.status!=='down', active=!!c.mapId&&c.hp>0&&c.status!=='down';
  const row=([id,product])=>{
    const recovery=POTION_IDS.includes(id), held=carriedSupply(c,id), stock=supplyStock(state.inventory,id);
    const limit=expandedTravelPacks?supplyCarryLimit(id):CARRY_LIMIT;
    const canPack=recovery||expandedTravelPacks, room=expandedTravelPacks?limit-held:potionCarryRoom(c,id,expandedCarry());
    const buff=recovery?null:supplyBuff(c,product.effect);
    const canRestock=recovery||expandedTravelPacks;
    const restockReason=restockBlockReason(c);
    return `<article class="provision-row" data-provision-row="${id}" tabindex="-1">${provisionIcon(product)}
      <div><strong>${product.name}</strong><small>${canPack?`${number(held)}${expandedTravelPacks?' / '+number(limit):''} carried · `:''}${number(stock)} shared</small>${recovery?'':`<small>${provisionDescription(product)}</small>`}</div>
      <div class="provision-actions">${canPack?`<label>Pack/return qty<input aria-label="Pack or return quantity for ${product.name}" data-provision-qty type="number" inputmode="numeric" min="1" max="${Math.max(limit,held)}" value="1" ${ready?'':'disabled'}></label>
      <button type="button" data-provision-transfer="take" data-provision-item="${id}" ${ready&&room>0&&stock?'':'disabled'}>Pack</button>
      <button type="button" data-provision-transfer="return" data-provision-item="${id}" ${ready&&held?'':'disabled'}>Return</button>`:''}
      ${canRestock?(recovery?`<button type="button" data-open-restock="${id}" aria-label="Open HP and SP restock with ${esc(product.name)} selected" ${restockReason?'disabled':''}>Restock…</button>`:held>=limit?`<span>Full · ${number(held)}/${number(limit)}</span>`:room<=0?'<span>Travel pack is full</span>':restockReason?`<small>${esc(restockReason)}</small>`:`<button type="button" data-open-restock="${id}">Restock…</button>`):''}${!recovery?`<button type="button" data-auto-supply="${id}" aria-pressed="${c.autoSupply?.[product.effect]===id}">Auto-use ${c.autoSupply?.[product.effect]===id?'on':'off'}</button><button type="button" data-provision-use="${id}" ${active&&fieldUtilityCount(c,id)&&!buff?'':'disabled'}>${buff===product?'Active':'Use'}</button>`:''}</div></article>`;
  };
  const entries=Object.entries(SUPPLY_CATALOG);
  const chooser = entries.map(([id,product])=>`<button type="button" class="travel-supply-choice" data-select-travel-supply="${id}" aria-pressed="${id===selectedTravelSupply}" title="${esc(product.name)}">${provisionIcon(product)}<span>${esc(product.name)}</span></button>`).join('');
  const chosen = entries.find(([id])=>id===selectedTravelSupply) || entries[0];
  return `<section class="shop-band"><h3>${esc(c.name)}${expandedTravelPacks?' · Travel supplies':` · ${carriedCount(c)} / ${CARRY_LIMIT} carried`}</h3>
    <p class="tiny muted">Restock HP and SP together. Pack and Return move potions between shared stock and this adventurer at camp. Auto-use draws from carried supplies.</p>
    <div class="detail-actions"><button type="button" class="primary" data-open-restock="potions" ${restockBlockReason(c)?'disabled':''}>Restock potions</button>${restockBlockReason(c)?`<small>${esc(restockBlockReason(c))}</small>`:''}</div>
    <div class="travel-supply-choices" role="group" aria-label="Choose a supply">${chooser}</div>
    <div class="travel-supply-selected">${row(chosen)}</div>
    <p class="tiny muted">Select a boost to enable automatic use of ${expandedTravelPacks?'packed supplies':'shared stock'}. Only one converter can be automatic at a time.</p>
    </section><button type="button" data-provision-merchant>Buy supplies at the supply counter</button>`;
}
function shop() {
  const slots = [...new Set(GEAR_SHOP.map(key => GEAR_ITEMS[key]?.slot).filter(Boolean)
    .map(slot => slot.startsWith('accessory') ? 'accessory1' : slot))];
  if (!slots.includes(shopSlot)) shopSlot = slots[0] || 'weapon';
  const groups = shopStock();
  const eligible = state.characters.filter(c => !c.mapId);
  const row = item => {
    const key = Object.keys(GEAR_ITEMS).find(id => GEAR_ITEMS[id] === item); // shop keys are item ids
    const fits = eligible.filter(c => canEquipGear(c.job, key, c.level));
    const owned = (state.inventory.gearItems || []).filter(instance => instance.itemId === key).length;
    return `<article class="shop-item item-preview-shop camp-rack-item ${fits.length ? '' : 'locked'}">
      <button class="station-item-select" type="button" data-rack-inspect="${esc(key)}" aria-pressed="${key===rackItem}" title="${esc(item.name)}">
        ${gearIconPath(item) ? `<img src="${esc(gearIconPath(item))}" alt="" width="30" height="30" loading="lazy">` : ''}
        <span><strong>${esc(item.name)}</strong><small>${owned} stored · ${fits.length ? 'Fits at camp' : 'Not eligible'}</small></span>
      </button>
      <span class="rack-price">${shopPriceLabel(key)}</span>
    </article>`;
  };
  if (!groups.some(group=>group.items.includes(GEAR_ITEMS[rackItem]))) rackItem='';
  const grid = groups.map(({ band, items }) => `<section class="shop-band"><h3>${esc(band[2])}</h3><div class="shop-grid">${items.map(row).join('')}</div></section>`).join('');
  const sellable = state.inventory.gearItems || [];
  const rack = groups.reduce((n, {items}) => n + items.length, 0);
  const tabs = `<div class="shop-tabs" role="group" aria-label="Choose equipment rack">${slots.map(slot => `<button type="button" data-shop-slot="${slot}" aria-pressed="${slot === shopSlot}" class="${slot === shopSlot ? 'is-on' : ''}">${esc(slot === 'accessory1' ? 'Accessories' : GEAR_SLOTS[slot])}</button>`).join('')}</div><div class="shop-tabs"><button type="button" data-shop-fit-filter aria-pressed="${shopFitOnly}" class="${shopFitOnly ? 'is-on' : ''}">Only gear my party can equip</button></div>`;
  const modes = `<div class="shop-tabs camp-merchant-modes" role="group" aria-label="Merchant section">${[['buy','Buy'],['sell','Sell']].map(([mode,label]) => `<button type="button" data-merchant-mode="${mode}" aria-pressed="${merchantMode === mode}" class="${merchantMode === mode ? 'is-on' : ''}">${label}</button>`).join('')}</div>`;
  const previewTabs=`<nav class="shop-tabs redesign-subnav" aria-label="Buy categories">${[['equipment','Equipment'],['supplies','Supplies']].map(([id,label])=>`<button data-merchant-counter="${id}" aria-pressed="${merchantCounter===id}">${label}</button>`).join('')}</nav>`;
  const previewBuy=(merchantCounter==='supplies'?`<section class="camp-panel">${supplyCounter()}</section>`:
    `<div class="redesign-split" data-inspection-layout><section class="camp-panel redesign-browser" aria-label="Equipment for sale">${tabs}${grid||'<p>No equipment matches this rack.</p>'}</section>
    <aside class="redesign-inspector" aria-label="Equipment comparison"><button type="button" class="redesign-inspect-back" data-inspect-back>‹ Back to equipment</button><div id="rack-item-preview" class="station-item-preview" aria-live="polite">${shopRackPreview(rackItem)}</div></aside></div>`);
  if(merchantMode==='sell')tradeBulk=true;
  const counter = `<div class="merchant-controls">${modes}${merchantMode==='buy'?previewTabs:''}</div>` +
    (merchantMode === 'sell' ? tradeInDesk() : previewBuy) + modalError;
  showModal('Camp merchant',campJournal('merchant','Provisioner’s Counter',
    'Buy gear for your adventurers, restock potions, or trade in unworn equipment. Bosses and elites are the main source of late gear; normal enemies rarely drop it.',
    gearIconPath(GEAR_ITEMS.sword),[['Personal Purse',`${number(state.inventory.zeny)}z`],['Items in rack',number(rack)],['Unworn gear',number(sellable.length)]],counter),
    'CAMP STATION · MERCHANT', {hub:'merchant'});
}
const characterPages = [
  ['overview', 'Overview', '◈'], ['gear', 'Equipment', '⬡'], ['skills', 'Skills', '✦'],
  ['stats', 'Stats', '▥'], ['job', 'Job Path', '⌁'],
];
function showCharacterModal(page, c, title, content) {
  const activePage = modal.open && modal.classList.contains('character-dialog') &&
    modal.dataset.page === page && modal.dataset.characterSheet === c.id &&
    $('modal-title').textContent === title;
  const scroll = activePage ? modal.querySelector('.sheet-page')?.scrollTop ?? 0 : 0;
  const nav = characterPages.map(([id,label,icon]) =>
    `<button type="button" data-character-page="${id}" data-id="${esc(c.id)}" ${id === page ? 'aria-current="page"' : ''}><span class="sheet-tab-icon" aria-hidden="true">${icon}</span><span>${label}</span></button>`
  ).join('');
  showModal(title, `<nav class="sheet-tabs character-sheet-tabs" aria-label="Character pages">${nav}</nav><div class="sheet-page" role="region" aria-labelledby="modal-title" tabindex="0">${content}</div>`,
    `${c.name} · ${JOBS[c.job].name} · BASE ${c.level} / JOB ${c.jobLevel}`);
  modal.dataset.page = page;
  modal.dataset.characterSheet = c.id;
  modal.classList.add('character-dialog');
  modal.querySelector('.sheet-page').scrollTop = scroll;
}
function updateCharacterVitals() {
  const c = selectedCharacters()[0], st = stats(c);
  const vitals = { health:`${formatHp(c.hp)} / ${formatHp(st.hp)}`, spirit:`${Math.floor(c.sp)} / ${st.sp}`,
    level:`${c.level} / ${c.jobLevel}`, field:c.mapId ? MAPS[c.mapId].name : 'Town', status:worldActivity(c), potions:carriedCount(c) };
  for (const node of $('character-vitals').querySelectorAll('[data-vital]')) {
    node.textContent = vitals[node.dataset.vital];
  }
}
function characterOverview(c) {
  const info = [['health','HP'],['spirit','SP'],['level','Base / Job Lv.'],['field','Location'],['status','Activity'],['potions','Potions']];
  showCharacterModal('overview',c,c.name,`<header class="sheet-profile"><img src="${sprites.portrait(c)}" alt=""><div><strong>${JOBS[c.job].name}</strong><p>${jobLineage(c.job).join(' → ')}</p></div><button data-world-character="${c.id}">Locate ↗</button></header>
    <dl id="character-vitals" class="sheet-vitals">${info.map(([id,label])=>`<div><dt>${label}</dt><dd data-vital="${id}"></dd></div>`).join('')}</dl>`);
  updateCharacterVitals();
}
function gearCompactSummary(item) {
  if (!item) return '';
  const parts = item.slot === 'weapon'
    ? [`ATK ${item.atk || 0}`, item.matk ? `MATK ${item.matk}` : '', `WLv.${item.weaponLevel || 1}`, `Range ${item.range || 1}`]
    : [`DEF ${item.def || 0}`, item.mdef ? `MDEF +${item.mdef}` : ''];
  for (const [key, label] of [['str', 'STR'], ['agi', 'AGI'], ['vit', 'VIT'], ['int', 'INT'], ['dex', 'DEX'], ['luk', 'LUK'], ['hp', 'HP'], ['sp', 'SP']]) {
    if (item[key]) parts.push(`${label} +${item[key]}`);
  }
  parts.push(traitText(item,SKILLS));
  parts.push(item.slots ? `[${item.slots}] slot${item.slots === 1 ? '' : 's'}` : '0 slots');
  if (item.equipLevel) parts.push(`Lv.${item.equipLevel}+`);
  return parts.filter(Boolean).join(' · ');
}
let autoSkillReview=null;
function autoSkillControls(c){
  const enabled=autoSkillEnabled(c);
  const training=buildTrainingTargets(c);
  return `<section class="skill-training-tools" aria-label="Automatic skill training">
    <div class="skill-tools-head"><div><strong>Auto Training</strong><small>Spends skill points for your build. Does not change Auto-Cast.</small></div><span class="training-state" data-enabled="${enabled}">${enabled?'On':'Off'}</span></div>
    <div class="skill-tools-actions">
      ${training?`<span class="tiny">Training build: ${esc(training.name)}</span>`:''}
      <button type="button" data-auto-skill-review ${c.status==='down'?'disabled':''}>Auto Skill Allocation</button>
      ${enabled?'<button type="button" data-auto-skill-off>Turn off</button>':''}
    </div>
  </section>`;
}
function trainingAvailability(build){
  const upcoming=build.unavailable.filter(x=>x.stage),missing=build.unavailable.filter(x=>!x.stage);
  return `${upcoming.length?`<p>Later jobs: ${upcoming.map(x=>esc(x.name+' ('+x.stage+')')).join(', ')}.</p>`:''}
    ${missing.length?`<p>Not trainable on this class line: ${missing.map(x=>esc(x.name)).join(', ')}.</p>`:''}`;
}
function showAutoSkillReview(c){
  const plan=autoSkillPlan(c),coverage=plan?.build??buildTrainingTargets(c);
  if(!plan){
    if(!coverage||c.status==='down'){toast('No eligible training plan for this build.');return;}
    const stage=skillRefundProgress(c)?.stage;
    if(stage&&stage.job!==c.job){
      const fromSheet=modal.open&&modal.dataset.page==='skills';
      showModal('Auto Skill Allocation',`<p>Spend the remaining ${stage.remaining} ${esc(JOBS[stage.job].name)} point${stage.remaining===1?'':'s'} in the skill tree first.</p><button type="button" data-back-to-training>Back to Skills</button>`,'SKILL TRAINING');
      modal.querySelector('[data-back-to-training]').onclick=()=>fromSheet?characterSkills(c):closeModal();
      return;
    }
    showModal('Skill training availability',`<p><strong>${esc(coverage.name)}</strong> has no verified trainable core for this job. No points will be spent.</p>${trainingAvailability(coverage)}`,'SKILL TRAINING');
    return;
  }
  const source=modal.open&&modal.dataset.page==='skills'?'sheet':'workspace';
  const refund=skillRefundProgress(c);
  const earlierOnly=plan.build.trainingOnly&&refund&&!plan.build.targets.some(id=>refund.ownerOf(id)===c.job);
  showModal('Review skill allocation',`<p><strong>${esc(c.name)} · ${esc(plan.build.name)}</strong></p>
    <p>Use ${plan.steps.length} of ${plan.start} available points now; ${plan.remaining} remain. Listed prerequisites may be trained first. Nothing changes until you confirm.</p>
    ${plan.futureReserved?`<p>${plan.futureReserved} ${plan.futureReserved===1?'point is':'points are'} held for later build ranks. Keep levelling, or spend them manually before an early job change.</p>`:''}
    ${plan.byJob.length?`<p>Job order: ${plan.byJob.map(({job,points})=>`${esc(JOBS[job].name)} ${points}`).join(' → ')}.</p>`:''}
    ${plan.blockedEarlier?`<p>${esc(JOBS[plan.blockedEarlier.job].name)} still has ${plan.blockedEarlier.remaining} points to spend before the next job unlocks. Review its prerequisites in the skill tree.</p>`:''}
    ${earlierOnly?'<p>This card lists earlier-job skills only. Current-job points are left unspent unless needed for a listed skill.</p>':''}
    ${plan.rows.length?`<ul>${plan.rows.map(row=>`<li>${esc(row.name)} · Lv. ${row.before} → ${row.after}${row.prerequisite?' (prerequisite)':''}</li>`).join('')}</ul>`:'<p>No build skills can level up at this Job level.</p>'}
    <p>Build goals: ${plan.build.goals.map(g=>esc(SKILLS[g.id].name)+' Lv. '+g.rank).join(', ')}.</p>
    ${plan.build.optional.length?`<p>Optional, not auto-trained: ${plan.build.optional.map(o=>esc(o.name)).join(', ')}.</p>`:''}
    ${trainingAvailability(plan.build)}
    <p>${plan.build.trainingOnly?'Apply once trains this preset now. Ongoing training is available for combat builds.':'Ongoing training spends future points on these goals as Job levels arrive, only for this build. Switching build or job turns it off.'}</p>
    <div class="modal-footer"><button type="button" data-modal-action="auto-skill-cancel">Cancel</button>
      <button type="button" data-modal-action="auto-skill-apply" ${plan.steps.length?'':'disabled'}>Apply once</button>
      ${autoSkillEnabled(c)||plan.build.trainingOnly?'':'<button type="button" class="primary" data-modal-action="auto-skill-enable">Enable ongoing training</button>'}
    </div>`,'SKILL TRAINING');
  autoSkillReview={id:c.id,key:plan.key,source};
  modal.dataset.page='auto-skill-review';
}
function characterSkills(c) {
  const build = selectedBuild(c.job, c.buildId), points = skillPointsFor(c);
  const refundStage=skillRefundProgress(c)?.stage;
  const st=stats(c);
  const elemental = st.element || JOB_ROLES[c.job] === 'support';
  showCharacterModal('skills', c, 'Skills & Auto-Combo', `<section class="sheet-skill-training" aria-label="Skill points and training">
    <div class="workspace-skill-launchers"><strong aria-live="polite">${points} skill point${points===1?'':'s'} available</strong>${fullSkillRefundControl(c)}</div>
    ${refundStage?`<p class="tiny muted">Spend ${refundStage.remaining} point${refundStage.remaining===1?'':'s'} in ${esc(JOBS[refundStage.job].name)}${refundStage.job===c.job?'.':' before training the next job.'}</p>`:''}
    ${autoSkillControls(c)}
    ${catchUpControls(c,{enabled:jobCatchUpReady()})}
  </section>
    <section class="sheet-skill-section" aria-labelledby="sheet-tree-title"><h3 id="sheet-tree-title">Skill tree · ${esc(JOBS[c.job].name)}</h3>${skillTree(c,{train:true,catchUp:jobCatchUpReady()})}</section>
    <section class="sheet-skill-section" aria-label="Auto-Cast and Auto-Buff setup"><div class="sheet-combo">${comboPlanner(c, { autoId: 'sheet-auto-skill', targetSlot: selectedComboSlot, targetBuffSlot: selectedBuffSlot })}</div></section>
    <section class="sheet-skill-section" aria-labelledby="sheet-build-title"><h3 id="sheet-build-title">Class build presets</h3><p>${build ? esc(build.name) + ' · ' + esc(build.style) : 'This job uses its signature skill.'}</p>${buildCards(c.job, c)}
    <div class="detail-actions">${classBuilds(c.job).length > 1 ? '<button data-action="builds">Choose combat build</button>' : ''}${elemental ? '<button data-action="spellbook">Prepare spell</button>' : ''}</div></section>`);
}
function refreshSkillSlotPicker(c, kind, index, open, { keyboard = false } = {}) {
  const inSheet = modal.open && modal.dataset.page === 'skills';
  if (inSheet) characterSkills(c); else renderWorkspace();
  const root = inSheet ? modal : $('workspace-content');
  const trigger = root.querySelector(`[data-select-${kind}-slot="${index}"]`);
  const option = open && keyboard && root.querySelector(`[data-assign-${kind}-slot="${index}"]:not(:disabled)`);
  const close = open && keyboard && root.querySelector(`[data-select-${kind}-slot=""]`);
  (option || close || trigger)?.focus({preventScroll: !keyboard});
}
function openCharacterPage(page, id) {
  const c = state.characters.find(unit => unit.id === id);
  if (!c) return;
  setSelection(c.id);
  if (page === 'gear') equipment();
  else if (page === 'skills') characterSkills(c);
  else if (page === 'stats') attributes();
  else if (page === 'job') advanceJob(c.id);
  else characterOverview(c);
  modal.querySelector('[aria-current="page"]')?.focus({preventScroll:true});
}
const workspacePages = [['overview','Overview'],['gear','Gear'],['skills','Skills'],['stats','Stats'],['jobs','Job']];
function setWorkspace(open) {
  if(open)manualHotbar.cancel();
  const panel = $('adventurer-panel');
  const wasOpen = workspaceOpen;
  if(!open)workspaceTabEpoch++;
  workspaceOpen = open;
  if (open) {
    delete panel.dataset.closing;
    panel.style.pointerEvents = '';
    if(wasOpen)panel.hidden = false;
    const c = selectedCharacters()[0];
    if (selected.size !== 1) setSelection(c?.id || state.characters[0].id);
    renderWorkspace();
    if (!wasOpen) animatePanelOpen(panel, window.innerWidth <= 680 ? 'bottom' : 'right');
    $('workspace-tabs').querySelector('[aria-current]')?.focus({preventScroll:true});
  } else if (wasOpen) {
    statDraft = {};
    pendingJob = null;
    panel.dataset.closing = 'true';
    panel.style.pointerEvents = 'none';
    animatePanelClose(panel, window.innerWidth <= 680 ? 'bottom' : 'right', () => {
      if (!workspaceOpen) {
        panel.hidden = true;
        delete panel.dataset.closing;
        panel.style.pointerEvents = '';
      }
    });
  } else {
    panel.hidden = true;
  }
}
function gearWorkbenchIcon(item) {
  const src=gearIconPath(item);
  return src?`<img class="gear-icon" src="${esc(src)}" width="26" height="26" alt="" loading="lazy">`:'<span class="gear-workbench-placeholder" aria-hidden="true"></span>';
}
const cleanGearName=(item,instance)=>item?`${instance?.refine?'+'+instance.refine+' ':''}${item.name}`:'Empty';
const gearSlotLabel=(slot)=>slot===OFFHAND_DAGGER_SLOT?OFFHAND_DAGGER_LABEL:GEAR_SLOTS[slot]||'Equipment';
const equipmentTileDescription=(item,instance)=>[
  gearBaseDetails(item),instance.refine?'Refine +'+instance.refine:'',gearWorkbenchEnchant(item,instance)?.lines.join(' · ')||(instance.affixes?.length?'Old roll (inactive)':''),
  (instance.cards||[]).map((id,i)=>cardSocketLabel(id,instance.cardStars?.[i]||0)).join(' · '),
  item.slots?(instance.cards||[]).length+'/'+item.slots+' sockets used':''
].filter(Boolean).join(' · ');
const equipmentTile=(item,instance,count,attributes,descriptionId)=>{
  const detail=equipmentTileDescription(item,instance);
  return `<div class="equipment-tile"><button type="button" ${attributes} aria-describedby="${descriptionId}" title="${esc(detail)}">
    ${gearWorkbenchIcon(item)}<span>${esc(cleanGearName(item,instance))}</span>${count>1?`<b aria-label="${gearCopyCount(count)}">×${count}</b>`:''}
    </button><small class="equipment-tile-detail" id="${descriptionId}" role="tooltip">${esc(detail)}</small></div>`;
};
function gearWorkbenchPager(key,title,page,total,size) {
  if(total<=size)return '';
  const pages=Math.ceil(total/size);
  return `<nav class="gear-workbench-pager" aria-label="${title}"><button type="button" data-gear-page="${key}" data-step="-1" ${page===0?'disabled':''}>Previous</button><small>${title} ${page*size+1}–${Math.min((page+1)*size,total)} of ${total}</small><button type="button" data-gear-page="${key}" data-step="1" ${page>=pages-1?'disabled':''}>Next</button></nav>`;
}
function gearWorkbenchComparison(c, before, selected) {
  if(!selected)return '';
  const {item,instance,target}=selected;
  const currently=c.gear?.[target], oldItem=gearItemFor(currently);
  const preview=gearPreviewForSlot(c,instance,target);
  const after=stats(preview);
  const sets=gearSetLines(item);
  const beforeSets=activeGearSets(c), afterSets=activeGearSets(preview);
  const gain=afterSets.filter(set=>!beforeSets.includes(set)).map(set=>set.name);
  const loss=beforeSets.filter(set=>!afterSets.includes(set)).map(set=>set.name);
  const setChange=[gain.length?'Activate: '+gain.join(', '):'',loss.length?'Lose: '+loss.join(', '):''].filter(Boolean).join(' · ');
  const detail=(label,base,copy)=>{
    if(!base||!copy)return `<div><strong>${label}</strong><p>Empty slot</p></div>`;
    const baseStats=[['atk','ATK'],['matk','MATK'],['def','DEF'],['mdef','MDEF'],['hp','HP'],['sp','SP'],['str','STR'],['agi','AGI'],['vit','VIT'],['int','INT'],['dex','DEX'],['luk','LUK']]
      .filter(([key])=>base[key]).map(([key,name])=>name+' '+base[key]).concat(base.slot==='footwear'&&base.walkSpeedPct?['Walk speed +'+base.walkSpeedPct+'%']:[]).join(' · ');
    const sockets=(copy.cards||[]).flatMap((id,i)=>id?[cardSocketLabel(id,copy.cardStars?.[i]||0)]:[]);
    const enchant=gearWorkbenchEnchant(base,copy);
    return `<div><strong>${label}</strong><dl>
      <dt>Base stats</dt><dd>${esc(baseStats||'None listed')}${base.equipLevel?' · Requires Base Lv. '+base.equipLevel:''}</dd>
      ${traitText(base,SKILLS)?`<dt>Specialty</dt><dd>${target===OFFHAND_DAGGER_SLOT?'Main hand only · ':''}${esc(traitText(base,SKILLS))}</dd>`:''}
      ${enchant?`<dt>Enchantments</dt><dd>${esc(enchant.lines.join(' · '))}<br><small>${esc(gearAffixText(copy))}</small></dd>`:
        copy.affixes?.length?'<dt>Legacy roll</dt><dd>Inactive</dd>':''}
      <dt>Refinement</dt><dd>${copy.refine?'+'+copy.refine:'None'}</dd>
      <dt>Cards</dt><dd>${esc(sockets.join(' · ')||(base.slots?'None slotted':'No slots'))}</dd>
    </dl></div>`;
  };
  return `<section class="gear-workbench-compare" aria-label="Compare selected equipment">
    <div class="gear-compare-head"><span class="eyebrow">Compare · ${esc(gearSlotLabel(target))}</span>
    <button class="primary" type="button" data-workspace-equip="${esc(instance.uid)}" data-equip-slot="${esc(target)}" ${!canEditFieldLoadout(c)?'disabled':''}>${!canEditFieldLoadout(c)?'Revive to equip':'Equip selected'}</button></div>
    <div class="gear-compare-pair"><div><small>Equipped</small><strong>${esc(cleanGearName(oldItem,currently))}</strong></div><div><small>Selected</small><strong>${esc(cleanGearName(item,instance))}</strong></div></div>
    ${target==='weapon'&&c.gear?.shield&&!preview.gear.shield?'<p class="gear-workbench-muted">This two-handed weapon will return the equipped shield to the Personal Bag.</p>':''}
    <div class="gear-delta">${gearStatDeltaMarkup(before,after)}</div>
    ${setChange?`<p class="gear-workbench-muted">Set bonuses · ${esc(setChange)}</p>`:''}
    <details class="gear-compare-sets"><summary>Compare item details</summary><div class="gear-compare-pair gear-compare-breakdown">${detail('Equipped',oldItem,currently)}${detail('Selected',item,instance)}</div></details>
    ${sets?`<details class="gear-compare-sets"><summary>Selected item set details</summary>${sets}</details>`:''}
  </section>`;
}
function gearWorkbenchMarkup(c,before,view) {
  const {groups,open,rolls,selection,unavailable}=view;
  const label=gearSlotLabel(workspaceSlot);
  const role=view.build?.name||JOBS[c.job].name;
  const groupHead=g=>`${gearWorkbenchIcon(g.item)}<span class="gear-workbench-group-meta"><strong>${esc(g.item.name)}</strong><small>${esc(gearSlotLabel(g.target))}${g.item.kind?' · '+esc(g.item.kind):''}</small></span><b>${gearCopyCount(g.rows.length)}</b>`;
  const roll=(row,index)=>{
    const {instance,item,count}=row;
    return equipmentTile(item,instance,count,`class="gear-workbench-roll" data-gear-roll="${esc(instance.uid)}" aria-pressed="${selection?.instance.uid===instance.uid}"`,'workbench-variant-'+index);
  };
  const rendered=groups.map((g,i)=>equipmentTile(g.item,{itemId:g.item.id},g.rows.length,
    `data-gear-group="${esc(g.key)}" aria-expanded="${g===open}"`,'workbench-group-'+i)).join('');
  return `<section class="gear-workbench" aria-label="Equipment workbench">
    <div class="gear-bag-toolbar"><div class="gear-bag-tabs" role="group" aria-label="Equipment scope">
      <button type="button" class="gear-bag-tab" data-gear-bag-mode="slot" aria-pressed="${gearBagMode==='slot'}">${esc(label)}</button>
      <button type="button" class="gear-bag-tab" data-gear-bag-mode="all" aria-pressed="${gearBagMode==='all'}">All gear</button>
    </div><button type="button" class="text-button" data-workspace-detail="equipment">Relic &amp; Full Sheet ↗</button></div>
    <div class="gear-workbench-sticky">
    <div class="gear-workbench-searchbar">
      <label>Search gear<input type="search" maxlength="90" id="workspace-gear-query" value="${esc(workspaceGearFilters.query)}" placeholder="Name, roll or card"></label>
      <label>Item type<select id="workspace-gear-type"><option value="">Any type</option>${view.kinds.map(k=>`<option value="${esc(k)}" ${k===view.kind?'selected':''}>${esc(k)}</option>`).join('')}</select></label>
    </div>
    <small class="gear-workbench-muted" role="status">${view.count} matching · ${view.blockedCount} not wearable</small>
    ${gearWorkbenchComparison(c,before,selection)}
    </div>
    <small class="gear-workbench-muted">Wearable gear, ordered by fit for ${esc(role)}. Select an item to compare its variants. Identical copies share one tile.</small>
    <div class="equipment-tile-grid">${rendered||'<p class="gear-empty-bag">No wearable matches for these filters.</p>'}</div>
    ${gearWorkbenchPager('groupPage','Item groups',view.groupPage,view.groupCount,GEAR_GROUPS_PER_PAGE)}
    ${open?`<section class="equipment-variants" aria-label="${esc(open.item.name)} variants"><h4>${esc(open.item.name)} variants</h4>
      <div class="equipment-tile-grid">${rolls.map(roll).join('')}</div>${gearWorkbenchPager('rollPage','Variants',view.rollPage,open.variants.length,GEAR_ROLLS_PER_PAGE)}</section>`:''}
    ${view.blockedCount?`<section class="gear-workbench-blocked" aria-label="Gear this character cannot wear">
      <h4>Not wearable · ${view.blockedCount}</h4>
      ${unavailable.map(g=>`<div class="gear-workbench-blocked-row">${groupHead(g)}<small>${esc(g.rows[0].reason)}</small></div>`).join('')}
      ${gearWorkbenchPager('blockedPage','Not wearable groups',view.blockedPage,view.blockedGroupCount,GEAR_GROUPS_PER_PAGE)}
    </section>`:''}
  </section>`;
}

function openAutoGearReview(c) {
  const plan=autoGearPlan(state,c);
  if(plan.error){toast(plan.error);return;}
  const gearName=i=>cleanGearName(gearItemFor(i),i);
  const gearSlots=characterGearSlots(c.job);
  const changes=plan.changes.map(x=>`<article class="auto-gear-row">
    <div class="auto-gear-row-title"><strong>${esc(gearSlots[x.slot])}</strong><small>${esc(x.reason)}</small></div>
    <div class="auto-gear-pair"><div><small>Currently worn</small><strong>${esc(gearName(x.before))}</strong>${x.before?.affixes?.length?`<small>${esc(gearAffixText(x.before))}</small>`:''}</div><div><small>Recommended</small><strong>${esc(gearName(x.after))}</strong>${x.after.affixes?.length?`<small>${esc(gearAffixText(x.after))}</small>`:''}${x.after.cards?.length?`<small>${x.after.cards.length} slotted card(s) kept intact</small>`:''}</div></div>
    <div class="gear-delta">${gearStatDeltaMarkup(x.statsBefore,x.statsAfter)}</div></article>`).join('');
  showModal('Review Auto Gear',`<section class="auto-gear-review">
    <div class="auto-gear-summary"><strong>${esc(c.name)} · ${esc(plan.build?.name||JOBS[c.job].name)}</strong><p>${esc(plan.role)} recommendation. It weighs build fit, stats, refinement, sets, and cards. No gear changes until you confirm.</p>
      ${plan.changes.length?`<div class="gear-delta" aria-label="Total projected changes">${gearStatDeltaMarkup(plan.before,plan.after)}</div>`:''}</div>
    ${changes || '<p>No suitable upgrades found in your bag for this build.</p>'}
    ${plan.locked.length?`<small class="muted">Kept as-is: ${plan.locked.map(x=>esc(gearSlots[x.slot]+' ('+x.reason+')')).join(' · ')}</small>`:''}
    <small class="muted">Replaced gear returns to your bag. No cards are removed and nothing is sold.</small>
    ${modalError}
    <footer class="modal-footer"><button type="button" data-modal-action="auto-gear-cancel">Close review</button>${plan.changes.length?`<button type="button" class="primary" data-modal-action="auto-gear-confirm">Equip ${plan.changes.length} recommended</button>`:''}</footer>
    </section>`,'EQUIPMENT · CAMP');
  modal.dataset.page='auto-gear';
  autoGearReview=plan.changes.length?{id:c.id,key:plan.key,count:plan.changes.length}:null;
  modal.querySelector('[data-modal-action="auto-gear-cancel"]')?.focus({preventScroll:true});
}
const socketPicker={uid:null,open:false,page:0,query:'',selected:''};
const socketPageSize=8;
function cardSocketPicker(uid,cards,unavailable){
  if(socketPicker.uid!==uid)Object.assign(socketPicker,{uid,open:false,page:0,query:'',selected:''});
  if(unavailable)return `<small>${unavailable}</small>`;
  if(!socketPicker.open)return '<button type="button" data-socket-picker-toggle>Choose a card</button>';
  const terms=socketPicker.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches=cards.filter(({id,stars})=>terms.every(term=>`${cardSocketLabel(id,stars)} ${cardStarEffectText(id,stars)}`.toLowerCase().includes(term)));
  const page=equipmentPage(socketPicker.page,matches.length,socketPageSize);
  socketPicker.page=page;
  const key=({id,stars})=>id+':'+stars;
  const rows=matches.slice(page*socketPageSize,(page+1)*socketPageSize);
  const active=rows.find(card=>key(card)===socketPicker.selected);
  return `<div class="card-socket-picker">
    <div class="card-picker-toolbar"><label>Search cards<input id="socket-card-search" type="search" maxlength="80" value="${esc(socketPicker.query)}" placeholder="Name or effect"></label><button type="button" data-socket-picker-toggle>Close picker</button></div>
    <div class="equipment-tile-grid">${rows.map(({id,stars,count})=>`<button type="button" data-socket-picker-card="${esc(key({id,stars}))}" aria-pressed="${key({id,stars})===socketPicker.selected}" title="${esc(cardStarEffectText(id,stars))}"><img src="${esc(CARDS[id].art||CARDS[id].icon)}" width="23" height="28" alt="" loading="lazy"><span>${esc(cardSocketLabel(id,stars))}</span><b>×${number(count)}</b></button>`).join('')||'<small>No matching cards.</small>'}</div>
    ${matches.length>socketPageSize?`<nav class="gear-workbench-pager" aria-label="Card pages"><button type="button" data-socket-picker-page="-1" ${page===0?'disabled':''}>Previous</button><small>Page ${page+1} of ${Math.ceil(matches.length/socketPageSize)}</small><button type="button" data-socket-picker-page="1" ${(page+1)*socketPageSize>=matches.length?'disabled':''}>Next</button></nav>`:''}
    ${active?`<div class="card-picker-confirm"><div><strong>${esc(cardSocketLabel(active.id,active.stars))}</strong><small>${esc(cardStarEffectText(active.id,active.stars))}</small></div><button type="button" class="primary" data-workspace-socket="${esc(active.id)}" data-card-stars="${active.stars}">Socket</button></div>`:''}
  </div>`;
}
function openCharacterRefinement(c){
  bagStation='refining';forgeSection='refine';forgePickerPage=0;forgeQuery='';forgeResult=null;
  const equipped=c?.gear?.[workspaceSlot];
  bagInspectUid=equipped&&GEAR_ITEMS[equipped.itemId]?.refineable?equipped.uid:'';
  bag();
}
function workspaceGear(c) {
  if(!Object.hasOwn(characterGearSlots(c.job),workspaceSlot))workspaceSlot='weapon';
  const current = c.gear?.[workspaceSlot], currentItem = current ? GEAR_ITEMS[current.itemId] : null, before = stats(c);
  const slotButton = ([id,label]) => {
    const instance = c.gear?.[id];
    const item = instance ? GEAR_ITEMS[instance.itemId] : null;
    const icon = item ? gearIconPath(item) : null;
    const locked=id==='shield'&&shieldEquipBlock(c);
    const eligibleCount = locked?0:(state.inventory.gearItems || []).filter(entry => entry.uid !== instance?.uid && gearFitsSlot(GEAR_ITEMS[entry.itemId], id) && canEquipGear(c.job, entry.itemId, c.level)).length;
    return `<button class="paperdoll-slot ${instance ? 'is-equipped' : 'is-empty'}" data-workspace-slot="${id}" aria-pressed="${workspaceSlot === id}" ${locked?`title="${esc(locked)}"`:''}>
      <span class="paperdoll-slot-icon">${icon ? `<img class="gear-icon" src="${esc(icon)}" alt="" width="24" height="24">` : '<span class="paperdoll-empty-dot" aria-hidden="true"></span>'}</span>
      <span class="paperdoll-slot-copy"><small>${esc(label)}${eligibleCount ? ` · <em>+${eligibleCount}</em>` : ''}</small><strong>${locked?'Two-handed weapon':instance ? esc(gearInstanceTitle(instance)) : 'Empty'}</strong></span>
    </button>`;
  };
  const slots = Object.entries(characterGearSlots(c.job));
  const paperDoll = `<div class="workspace-gear"><div>${slots.slice(0,4).map(slotButton).join('')}</div>
    <figure class="workspace-doll">
      <img alt="" src="${sprites.portrait(c)}">
      <figcaption>${esc(JOBS[c.job].name)} · Lv.${c.level}</figcaption>
      <div class="workspace-doll-links">
        <button type="button" data-workspace-refine>Refine</button>
      </div>
    </figure>
    <div>${slots.slice(4).map(slotButton).join('')}</div></div>`;

  const view=collectGearWorkbench(c,state.inventory.gearItems,{slot:workspaceSlot,scope:gearBagMode,...workspaceGearFilters});

  const cards = current?.cards || [];
  const capacity = current?.itemId===FORGE_SOCKET_ITEM&&!unlocksForgeGear()?cards.length:(currentItem?.slots??0);
  const looseCards = visibleCardIds(c).filter(id=>futureMvpCardFitsSlot(id,workspaceSlot)).flatMap(id => looseCardStacks(state.inventory,id).map(stack=>({id,...stack})));
  const socketUnavailable=c.mapId?'Return to camp to socket cards.':c.status==='down'?'Recover before socketing cards.':'';
  const socketControls = capacity ? `<div class="gear-socket-strip">
    <div class="gear-socket-head"><span>Card Sockets · <strong>${cards.length}/${capacity}</strong></span>${!cards.length && !looseCards.length ? '<small class="muted">Farm cards in Payon Cave / Morroc</small>' : ''}</div>
    ${cards.length ? `<div class="gear-socket-pills">${cards.map((id, index) => {
      const stars = current.cardStars?.[index] || 0;
      return `<span class="socket-chip is-filled"><img src="${esc(CARDS[id]?.icon || '')}" alt="" width="14" height="14"><strong>${esc(cardSocketLabel(id,stars))}</strong><small>${esc(cardStarEffectText(id,stars))}</small><button type="button" data-workspace-unsocket="${index}" aria-label="Remove ${esc(cardSocketLabel(id,stars))}" ${socketUnavailable ? 'disabled' : ''}>✕</button></span>`;
    }).join('')}</div>` : ''}
    ${cards.length < capacity && looseCards.length ? cardSocketPicker(current.uid,looseCards,socketUnavailable) : ''}
  </div>` : '';

  const equippedBar = current && currentItem ? `<article class="gear-inspector-bar is-equipped">
    <div class="gear-inspector-main">
      ${gearIconPath(currentItem) ? `<img class="gear-icon gear-icon-lg" src="${esc(gearIconPath(currentItem))}" alt="" width="28" height="28">` : ''}
      <div>
        <div class="gear-title-row"><span class="eyebrow">${esc(characterGearSlots(c.job)[workspaceSlot])}</span><strong>${esc(gearInstanceTitle(current))}</strong></div>
        <p class="gear-base-stats">${esc(gearCompactSummary(currentItem))}${gearAffixText(current) ? ` · ${esc(gearAffixText(current))}` : ''}${currentItem.kind==='Katar'?` · Katar handling: ${katarPowerText(currentItem,current.refine)} physical ATK`:''}</p>
      </div>
    </div>
    <div class="gear-inline-actions"><button type="button" data-workspace-unequip ${!canEditFieldLoadout(c) ? 'disabled' : ''}>Unequip</button></div>
  </article>` : `<div class="gear-inspector-bar is-empty"><span><strong>${esc(characterGearSlots(c.job)[workspaceSlot])}</strong> · ${workspaceSlot==='shield'&&shieldEquipBlock(c)?'Locked by equipped weapon':'Empty slot'}</span>${workspaceSlot==='shield'&&shieldEquipBlock(c)?`<small>${esc(shieldEquipBlock(c))}</small>`:workspaceSlot===OFFHAND_DAGGER_SLOT?'<small>Requires two daggers and no shield. The off-hand contributes half its weapon ATK.</small>':'<button type="button" data-workspace-shop>Buy at Merchant ↗</button>'}</div>`;

  const activeSets = activeGearSets(c);
  const setBlock = gearSetSummary(c);
  const setDrawer = setBlock ? `<details class="gear-sets-drawer" ${activeSets.length ? 'open' : ''}><summary>Equipment Set Bonuses${activeSets.length ? ` · ${activeSets.length} active` : ''}</summary>${setBlock}</details>` : '';

  return `${paperDoll}<div class="workspace-section workspace-gear-body">
    ${c.mapId ? '<p class="camp-notice">You can swap gear here. Refining and card sockets are handled at camp.</p>' : ''}
    <div class="auto-gear-entry"><div><strong>Auto Gear</strong><small>${!canEditFieldLoadout(c)?'Revive this adventurer first':'Review suggested upgrades for this build.'}</small></div><button type="button" data-workspace-auto-gear ${!canEditFieldLoadout(c)?'disabled':''}>Review Auto Gear</button></div>
    ${equippedBar}
    ${socketControls}
    ${gearWorkbenchMarkup(c,before,view)}
    ${setDrawer}
  </div>`;
}
const directSkillRefundReady=()=>currentSession?.mode==='test'||skillRefundReaderReady&&cloudReady();
function fullSkillRefundControl(c){
  const hasRanks=Object.keys(c.skills??{}).some(id=>c.job==='novice'||SKILLS[id]?.job!=='novice');
  if(!hasRanks)return '';
  const resetAvailable=directSkillRefundReady()&&Boolean(skillRefundQuote(c));
  const hint=!catchUpFullyCompleted(c)?'Finish earlier-job catch-up and spend its points before resetting skills.':c.mapId?'Return to camp to reset skills.':!directSkillRefundReady()?
    'Connect to a compatible cloud save to reset skills.':'Recover this adventurer before resetting skills.';
  return `<button type="button" data-review-full-skill-refund ${resetAvailable?'':'disabled'}>Reset skills</button>
    ${resetAvailable?'':`<small>${hint}</small>`}`;
}
function openFullSkillRefund(c) {
  const quote=skillRefundQuote(c);
  if(!quote||!directSkillRefundReady())return;
  const fromSheet=modal.open&&modal.dataset.characterSheet===c.id&&modal.dataset.page==='skills';
  showModal('Reset skills', `<section class="auto-gear-review" aria-label="Confirm full skill reset">
    <p><strong>${quote.total} skill points</strong> will be available immediately. Spend them in the normal skill tree, starting with ${esc(JOBS[quote.stages[0].job].name)}.</p>
    <p>Learned ranks, shortcuts and auto-training reset. Level, stats and gear stay the same.${c.job!=='novice'?' Basic Novice training stays.':''}</p>
    ${modalError}<footer class="modal-footer"><button type="button" data-skill-refund-cancel>Cancel</button>
    <button type="button" class="primary" data-skill-refund-confirm>Reset skills</button></footer>
  </section>`,'CHARACTER · SKILLS');
  modal.dataset.page='skill-refund';
  const cancel=modal.querySelector('[data-skill-refund-cancel]');
  cancel.onclick=()=>fromSheet?characterSkills(c):closeModal();
  cancel.focus({preventScroll:true});
  modal.querySelector('[data-skill-refund-confirm]').onclick=()=>{
    if(!directSkillRefundReady())return;
    if(issue({type:'full-skill-refund',ids:[c.id],expected:quote.key},{quiet:true,close:!fromSheet})){
      selectedComboSlot=null;selectedBuffSlot=null;
      skillJobFilter=quote.stages[0].job;
      renderWorkspace();
      if(fromSheet)characterSkills(c);
      toast(`${quote.total} skill points available. Start with ${JOBS[quote.stages[0].job].name}.`);
    }
  };
}
function workspaceSkills(c) {
  const st = stats(c), canEdit = canEditFieldLoadout(c);
  const active = SKILLS[activeSkillId(c)];
  const points = skillPointsFor(c);
  const filter = skillJobFilters(c.job, skillJobFilter);
  const refund=skillRefundProgress(c),refundStage=refund?.stage;
  const training = filter.active.rows.map(([id]) => skillRow(c, id,{catchUp:jobCatchUpReady()})).join('');
  const builds = buildCards(c.job, c);
  const castInfo = roCastReadout(st);
  const hasLegacyTech = Boolean(c.techniques && Object.values(c.techniques.ranks || {}).some(Boolean));
  const available = hasLegacyTech ? Object.entries(FIELD_SKILLS).filter(([id]) => fieldSkillAvailable(c.job, id)) : [];
  const legacySlots = hasLegacyTech ? `<details class="legacy-tech-details"><summary>Legacy field hotbar (keys 2–3)</summary>${[0, 1].map(index => {
    const slot = c.techniques?.slots[index];
    const options = available.filter(([id]) => c.techniques?.ranks[id]).map(([id, skill]) => `<option value="${id}" ${slot?.id === id ? 'selected' : ''}>${skill.name}</option>`).join('');
    return `<div class="workspace-slot"><label>Key ${index + 2}<select data-workspace-skill-slot="${index}" ${!canEdit ? 'disabled' : ''}><option value="">Empty</option>${options}</select></label>
      <label><input type="checkbox" data-workspace-skill-auto="${index}" ${slot?.auto ? 'checked' : ''} ${canEdit && slot ? '' : 'disabled'}> Auto-cast</label></div>`;
  }).join('')}</details>` : '';
  return `<div class="workspace-section workspace-skills-body">
    <div class="workspace-skill-launchers" role="group" aria-label="Skill views">
      <button type="button" data-workspace-detail="manual-hotbar">Edit shortcuts</button>
      <button type="button" data-workspace-detail="skills">Full skill sheet</button>
      ${fullSkillRefundControl(c)}
    </div>
    ${autoSkillControls(c)}
    ${catchUpControls(c,{enabled:jobCatchUpReady()})}
    ${comboPlanner(c, { targetSlot: selectedComboSlot, targetBuffSlot: selectedBuffSlot })}
    <div class="skill-cast-banner ${castInfo.instant ? 'is-instant' : ''}">
      <div>
        <strong>Cast Time · ${esc(castInfo.badge)}</strong>
        <small>${esc(castInfo.detail)}${active ? ` · Lead: ${esc(active.name)} (+${learnedSkillPower(c)} pwr)` : ''}</small>
      </div>
      <span class="skill-pts-pill ${points > 0 ? 'has-pts' : ''}">${points} skill ${points === 1 ? 'point' : 'points'}</span>
    </div>
    ${refundStage?`<div class="skill-cast-banner" role="status" data-skill-refund-progress>
      <div><strong>${esc(JOBS[refundStage.job].name)} · ${refundStage.remaining} left to spend</strong>
      <small>${refundStage.job!==c.job?'Finish this job’s points to unlock the next job.':'Spend the remaining points in your current job.'}</small></div>
      <button type="button" data-skill-filter="${esc(refundStage.job)}">Show ${esc(JOBS[refundStage.job].name)} skills</button>
    </div>`:''}
    <div class="skill-train-head">
      <h3>Train &amp; Slot · ${esc(JOBS[c.job].name)}</h3>
      <div class="skill-filter-pills" role="group" aria-label="Filter skills by job">
        ${filter.options.map(({ id, name, rows }) => `<button type="button" class="skill-filter-pill ${filter.active.id === id ? 'is-on' : ''}" data-skill-filter="${esc(id)}" aria-pressed="${filter.active.id === id}">${esc(name)} <span>(${rows.length})</span></button>`).join('')}
      </div>
    </div>
    
    <div class="skill-rows-list">${training || '<p class="tiny muted">No skills are available on this job line.</p>'}</div>
    <details class="skill-tree-drawer">
      <summary>Class Dependency Tree &amp; Build Presets</summary>
      ${skillTree(c)}
      ${builds ? `<h4>Class Build Presets</h4>${builds}` : ''}
    </details>
    ${legacySlots}
  </div>`;
}
function openStatAllocationReview(c,{source='workspace',draft=statDraft}={}) {
  const review = statAllocationReview(c, draft);
  if (!review) { toast('No status points can be allocated right now.'); return; }
  const rows = review.rows.map(row => `<article class="auto-gear-row" data-stat-review-row="${row.id}">
    <div class="auto-gear-row-title"><strong>${ATTRIBUTES[row.id].short} · ${row.before} → ${row.after} (+${row.after - row.before})</strong><small>${row.cost} pts</small></div>
    ${row.manual ? `<small>${row.manual} from your draft · ${row.automatic} from Auto-allocate</small>` : ''}
    </article>`).join('');
  showModal('Review stat allocation', `<section class="auto-gear-review" aria-label="Stat allocation preview">
    <div class="auto-gear-summary"><strong>${esc(c.name)} · ${esc(review.buildName || JOBS[c.job].name)}</strong>
    <p>Priorities: <strong>${review.priorities.map(id=>ATTRIBUTES[id].short).join(' → ')}</strong></p>
    <p>Base stats only, before gear and buffs. No points are spent until you confirm.</p>
    <p><strong>${review.cost} pts to spend</strong> · ${review.remaining} of ${review.available} pts remaining</p></div>
    ${rows}
    ${modalError}
    <footer class="modal-footer"><button type="button" data-modal-action="stat-review-cancel">Cancel</button>
    <button type="button" class="primary" data-modal-action="stat-review-confirm">Confirm allocation</button></footer>
    </section>`, 'CHARACTER · STATS');
  modal.dataset.page = 'stat-review';
  statReview = {...review,source,id:c.id,draft:{...draft}};
  modal.querySelector('[data-modal-action="stat-review-cancel"]')?.focus({preventScroll:true});
}
function openStatResetReview(c){
  const quote=statResetQuote(c);
  if(!quote)return;
  showModal('Reset trained stats', `<section class="auto-gear-review" aria-label="Stat reset preview">
    <p>${esc(c.name)} gets <strong>${quote.refund} status points back</strong>. Base stats return to 1. Gear, skills and level stay the same.</p>
    <ul>${quote.rows.map(row=>`<li>${esc(ATTRIBUTES[row.id].short)}: ${row.raised+1} → 1</li>`).join('')}</ul>
    ${modalError}<footer class="modal-footer"><button type="button" data-stat-reset-cancel>Cancel</button>
    <button type="button" class="primary" data-stat-reset-confirm>Confirm stat reset</button></footer>
    </section>`,'CHARACTER · STATS');
  modal.dataset.page='stat-reset';
  modal.querySelector('[data-stat-reset-cancel]').onclick=()=>closeModal();
  modal.querySelector('[data-stat-reset-cancel]').focus({preventScroll:true});
  modal.querySelector('[data-stat-reset-confirm]').onclick=()=>{
    if(issue({type:'stat-reset',ids:[c.id],expected:quote.key},{quiet:true,close:true})){
      statDraft={};
      renderWorkspace();
      toast(`${quote.refund} status points refunded.`);
    }
  };
}
function workspaceStats(c) {
  const attributeCap = attributeCapForLevel(c.level), baseCap = baseStatCapForLevel(c.level);
  const before = stats(c), planned = { ...c.attributes }, canTrain = c.status !== 'down';
  for (const [key, value] of Object.entries(statDraft)) planned[key] = (planned[key] || 0) + value;
  const remaining = availablePoints({ ...c, attributes: planned });
  const after = stats({ ...c, attributes: planned });
  const castInfo = roCastReadout(after);
  const subStats = [
    ['HP / SP', `${number(after.hp)} / ${number(after.sp)}`],
    ['ATK', `${after.combatAtk} (combat scale ×${Number(after.damageScale.toFixed(2))})`],
    ['MATK', `${after.combatMatk} (combat scale ×${Number(after.damageScale.toFixed(2))})`],
    ['DEF', `${after.softDef} + ${after.hardDef} (${after.def})`],
    ['MDEF', `${after.softMdef} + ${after.hardMdef} (${after.mdef})`],
    ['HIT / FLEE', `${after.hitScore} / ${after.fleeScore}+${after.perfectDodge}`],
    ['CRIT', `${Math.round(after.crit * 100)}%`],
    ['ASPD', `${after.aspd} / ${after.maxAspd}`],
    ...(after.footwearWalkPct?[['Footwear walk speed', `+${after.footwearWalkPct}%`]]:[]),
    ...(after.accessoryWalkPct?[['Accessory move speed', `+${after.accessoryWalkPct}%`]]:[]),
    ...(after.skillDamagePct?[['Damaging skills', `+${after.skillDamagePct}%`]]:[]),
    ['Cast Time', castInfo.badge],
  ];
  return `<div class="workspace-section">
    <div class="ro-level-banner">
      <div><small>BASE LEVEL</small><strong>Lv. ${c.level} / ${MAX_BASE_LEVEL}</strong></div>
      <div><small>STATUS POINTS</small><strong>${remaining} pts</strong></div>
      <div><small>ATTACK RATE</small><strong>${(1 / after.interval).toFixed(2)} /s</strong></div>
    </div>
    <div class="workspace-meter-list ro-substats-grid">${subStats.map(([label, value]) => `<div><small>${esc(label)}</small><strong>${esc(value)}</strong></div>`).join('')}</div>
    <p class="tiny muted">Base stats cap at ${baseCap}. Lv. 99 unlocks 120 base stats and 192 ASPD. ${esc(castInfo.detail)}</p>
    ${bossCardDamageMarkup(after.ordinary)}
    ${canTrain ? '' : '<p class="camp-notice">Recover before allocating status points.</p>'}
    ${Object.entries(ATTRIBUTES).map(([id, attr]) => {
      const added = planned[id] || 0;
      const ro = after.roAttributes[id];
      const dormant = Math.max(0, added - attributeCap);
      const cost1 = ro.nextCost;
      const maxStep5 = Math.max(0, Math.min(5, attributeCap - added));
      const cost5 = maxStep5 > 0 ? statRangeCost(added, maxStep5) : Infinity;
      return `<div class="workspace-item ro-stat-row">
        <div>
          <div class="ro-stat-head"><strong>${id.toUpperCase()} · ${ro.base}${ro.bonus ? ` <span class="stat-bonus">+${ro.bonus}</span>` : ''}</strong><span class="stat-cost-pill">${added >= attributeCap ? `MAX ${baseCap}` : `Cost ${cost1}`}</span></div>
          <p>${esc(attr.effect)}${dormant ? ` · ${dormant} saved above your cap, active at Lv. 99` : ''}</p>
        </div>
        <div class="workspace-stepper">
          <button data-workspace-stat="${id}" data-delta="-1" aria-label="Remove pending ${id.toUpperCase()}" ${canTrain && statDraft[id] ? '' : 'disabled'}>−</button>
          <button data-workspace-stat="${id}" data-delta="1" aria-label="Add ${id.toUpperCase()}" ${canTrain && added < attributeCap && remaining >= cost1 ? '' : 'disabled'}>+</button>
          <button data-workspace-stat="${id}" data-delta="${maxStep5 || 5}" class="step-five" aria-label="Add 5 ${id.toUpperCase()}" title="Raise by up to 5 (${cost5 === Infinity ? 'MAX' : cost5 + ' pts'})" ${canTrain && maxStep5 > 0 && remaining >= cost5 ? '' : 'disabled'}>+5</button>
        </div>
      </div>`;
    }).join('')}
    <div class="gear-delta">${gearStatDeltaMarkup(before, after)}</div>
    <div class="workspace-stat-actions">
      <button data-workspace-apply-stats class="primary" ${canTrain && Object.keys(statDraft).length ? '' : 'disabled'}>Apply stat points</button>
      <button data-workspace-auto-allocate ${canTrain && remaining > 0 ? '' : 'disabled'} title="Review planned status points following ${esc(statAllocationFocus(c).buildName || 'the selected')} build">Auto-allocate · ${esc(statAllocationFocus(c).buildName || 'Build')}</button>
      ${Object.keys(statDraft).length ? '<button type="button" data-workspace-reset-stats>Reset draft</button>' : ''}
      ${Object.values(c.attributes??{}).some(value=>value>0)?`<button type="button" data-review-stat-reset ${statResetQuote(c)?'':'disabled title="Return to camp to reset trained stats"'}>Reset trained stats</button>`:''}
    </div>
  </div>`;
}
function branchPreviewChain(jobId) {
  const kids = jobChoices(jobId);
  if (!kids.length) return 'Standalone mastery path';
  return kids.map(([cid, cj]) => {
    const grand = jobChoices(cid).map(([, gj]) => gj.name);
    return grand.length ? `${cj.name} (${grand.join(' / ')})` : cj.name;
  }).join(' · ');
}

function promotionTrainingHint(c){
  if(autoSkillEnabled(c)&&autoSkillPlan(c)?.futureReserved)
    return 'Auto-training is holding points for later ranks. Keep levelling, or spend them manually before advancing.';
  const readiness=promotionTrainingReadiness(c);
  if(readiness.status==='needs-training')
    return `Spend your ${readiness.points} remaining skill ${readiness.points===1?'point':'points'} in Skills before advancing.`;
  if(readiness.status==='capacity')
    return `This save cannot currently train enough ranks to use all your remaining skill points. This shortage does not block promotion.`;
  return '';
}

function workspaceJobs(c) {
  const gate = promotionRequirement(c.job);
  const choices = jobChoices(c.job);
  const busy = c.cast?.kind === 'retreat';
  const meetsLevels = c.jobLevel >= gate.jobLevel && c.level >= gate.baseLevel;
  const eligible = c.status !== 'down' && !busy && meetsLevels;
  const trainingHint = choices.length && eligible ? promotionTrainingHint(c) : '';
  const catchUpHint=choices.length&&c.jobLevel<JOBS[c.job].jobLevelCap&&c.job!=='novice'
    ?(jobCatchUpReady()?'You can earn missing '+JOBS[c.job].name+' levels later via Earlier-job catch-up in Skills.':'Waiting until job cap preserves earlier-job points; catch-up requires a compatible session.'):'';
  const jobPct = choices.length ? Math.min(100, Math.round((c.jobLevel / Math.max(1, gate.jobLevel)) * 100)) : 100;
  const statusBadge = !choices.length
    ? '<span class="job-gate-pill is-max">Final Advancement</span>'
    : eligible
      ? '<span class="job-gate-pill is-ready">Ready to Advance</span>'
      : meetsLevels
        ? `<span class="job-gate-pill is-camp">${busy ? 'Finish or cancel retreat' : 'Recover to advance'}</span>`
        : `<span class="job-gate-pill">Job Lv. ${c.jobLevel}/${gate.jobLevel}${gate.baseLevel > 1 ? ` · Base ${c.level}/${gate.baseLevel}` : ''}</span>`;

  const banner = `<div class="job-progress-banner">
    <img class="job-banner-sprite" src="${sprites.portrait(c)}" alt="" width="44" height="44">
    <div class="job-banner-copy">
      <div class="job-banner-top"><strong>${esc(jobLineage(c.job).join(' → '))}</strong>${statusBadge}</div>
      <small>${choices.length ? `Next promotion at Job Lv. ${gate.jobLevel}${gate.baseLevel > 1 ? ` & Base Lv. ${gate.baseLevel}` : ''}. Equipment & compatible skills carry over.` : 'This adventurer has mastered the pinnacle of their job lineage.'}</small>
      ${trainingHint ? `<small>${esc(trainingHint)}</small>` : ''}
      ${catchUpHint ? `<small>${esc(catchUpHint)}</small>` : ''}
      ${choices.length ? `<div class="progress job-gate-bar"><i style="width:${jobPct}%"></i></div>` : ''}
    </div>
  </div>`;

  if (c.job === 'novice') {
    const classicChoices = choices.filter(([, job]) => job.tier !== 'expanded');
    const expandedChoices = choices.filter(([, job]) => job.tier === 'expanded');
    const renderCallingCard = ([id, job], compact = false) => {
      const selectedCard = pendingJob === id;
      const roleLabel = ROLE_LABELS[JOB_ROLES[id]] || job.role || 'Adventurer';
      const subPath = jobChoices(id).map(([, cj]) => cj.name).join(' · ') || 'Specialist';
      return `<button type="button" class="novice-job-card ${compact ? 'is-compact' : ''} ${selectedCard ? 'is-selected' : ''}" data-workspace-job="${id}" aria-pressed="${selectedCard}">
        <img class="novice-job-sprite" src="${sprites.portrait({ ...c, job: id })}" alt="" width="38" height="38" loading="lazy">
        <span class="novice-job-info">
          <strong>${esc(job.name)}</strong>
          <small class="novice-job-role">${esc(roleLabel)}</small>
          ${compact ? '' : `<small class="novice-job-branches">→ ${esc(subPath)}</small>`}
        </span>
      </button>`;
    };
    const chosen = pendingJob && JOBS[pendingJob] ? JOBS[pendingJob] : null;
    const inspectBox = `<div class="job-inspect-box ${chosen ? 'has-choice' : ''}">
      ${chosen ? `<div class="job-inspect-head">
          <img src="${sprites.portrait({ ...c, job: pendingJob })}" alt="" width="42" height="42">
          <div>
            <span class="eyebrow">SELECTED CALLING</span>
            <strong>${esc(chosen.name)}</strong>
            <small>Advancement path · ${esc(branchPreviewChain(pendingJob))}</small>
          </div>
        </div>
        <p>${esc(chosen.description || 'Train in this discipline at Prontera sanctuary.')}</p>`
        : '<p class="tiny muted">Click any calling above to preview its outfit, combat role, and 2nd/Transcendent promotion path.</p>'}
      <button type="button" class="primary job-promote-btn" data-workspace-promote ${pendingJob && eligible ? '' : 'disabled'}>${pendingJob ? `Confirm job change · ${esc(JOBS[pendingJob].name)}` : 'Confirm job change'}</button>
    </div>`;

    return `<div class="workspace-section workspace-jobs-panel">
      ${banner}
      <div class="job-group-head"><h3>Classic First Callings</h3><span class="tiny muted">6 core Ragnarok paths</span></div>
      <div class="novice-job-grid">${classicChoices.map(entry => renderCallingCard(entry, false)).join('')}</div>
      ${expandedChoices.length ? `<div class="job-group-head"><h3>Special &amp; Expanded Callings</h3><span class="tiny muted">${expandedChoices.length} specialist paths</span></div>
      <div class="novice-job-grid is-expanded">${expandedChoices.map(entry => renderCallingCard(entry, true)).join('')}</div>` : ''}
      ${inspectBox}
    </div>`;
  }

  // The banner already shows the path taken. The tree only needs this
  // adventurer's current class and choices they can actually make next.
  const label = (id,tag) => `<img class="job-node-sprite" src="${sprites.portrait({ ...c, job: id })}" alt="" width="26" height="26"><span class="job-node-text"><strong>${esc(JOBS[id].name)}</strong><small>${tag}</small></span>`;
  const next = choices.map(([id]) => `<li class="job-node is-next"><button type="button" class="job-node-button ${pendingJob === id ? 'is-selected' : ''}" data-workspace-job="${id}" aria-pressed="${pendingJob === id}">${label(id,'Next')}</button></li>`).join('');
  const tree = `<ul class="job-tree is-focused"><li class="job-node is-current"><div class="job-node-card">${label(c.job,'Current')}</div>${next ? `<ul>${next}</ul>` : ''}</li></ul>`;
  const chosenNext = choices.find(([id])=>id===pendingJob)?.[1];
  return `<div class="workspace-section workspace-jobs-panel">
    ${banner}
    ${tree}
    ${choices.length ? `<div class="job-inspect-box ${chosenNext ? 'has-choice' : ''}">
      <p>${chosenNext ? `<strong>${esc(chosenNext.name)}</strong> — ${esc(chosenNext.description || '')}` : 'Select a Next Promotion card above to preview its specialization.'}</p>
      <button type="button" class="primary job-promote-btn" data-workspace-promote ${chosenNext && eligible ? '' : 'disabled'}>${chosenNext ? `Confirm job change · ${esc(chosenNext.name)}` : 'Confirm job change'}</button>
    </div>` : ''}
  </div>`;
}
// Everything about the adventurer's own sheet: progression, combat numbers and identity.
// Tactics and farming orders stay with the party monitor on the command deck.
function workspaceOverview(c) {
  const st = stats(c), party = partyOf(state, c), job = JOBS[c.job];
  const ready = c.jobLevel >= promotionLevel(c.job);
  const where = c.mapId ? `${MAPS[c.mapId].name} · ${worldActivity(c)}` : c.status === 'down' ? 'Defeated · recover at camp' : 'Town';
  return `<div class="workspace-section"><p>${jobLineage(c.job).join(' → ')}</p>
    <div class="workspace-actions"><button type="button" data-workspace-detail="wardrobe" aria-haspopup="dialog">Wardrobe</button></div>
    <div class="workspace-meter-list">${[['Base Lv.', c.level], ['Job Lv.', `${c.jobLevel} / ${job.jobLevelCap || (c.job === 'novice' ? 10 : 50)}`], ['Max HP', st.hp], ['Max SP', st.sp], ['ATK / DEF', `${st.combatAtk} / ${st.def}`], ['Potions', `${carriedCount(c,'hp')} HP · ${carriedCount(c,'sp')} SP carried`]].map(([label, value]) => `<div><small>${label}</small><strong>${value}</strong></div>`).join('')}</div>
    <div class="detail-row"><span>Base EXP</span><strong>${number(c.exp)} / ${baseNeed(c.level)}</strong></div><div class="progress"><i style="width:${Math.min(100, c.exp / baseNeed(c.level) * 100)}%"></i></div>
    <div class="detail-row"><span>Job EXP</span><strong>${ready ? 'Job change ready' : `${number(c.jobExp)} / ${jobNeed(c.jobLevel, c.job)}`}</strong></div><div class="progress"><i style="width:${Math.min(100, c.jobExp / jobNeed(c.jobLevel, c.job) * 100)}%"></i></div>
    <div class="detail-row"><span>Pet</span><strong>${c.pet ? esc(petName(c.pet)) : 'None'}</strong></div>
    <div class="detail-row"><span>Card combos</span><strong>${activeCardCombos(c).map(combo => `${esc(combo.name)} (${esc(combo.description)})`).join(', ') || 'None active'}</strong></div>
    <div class="detail-row"><span>Role</span><strong>${ROLE_LABELS[JOB_ROLES[c.job]]}</strong></div>
    <div class="detail-row"><span>Location</span><strong>${esc(where)}</strong></div>
    <div class="detail-row"><span>Party</span><strong>${party ? `${esc(party.name)} · ${isLeader(state, c) ? 'Leader' : 'Follower'}` : 'Solo'}</strong></div>
    <div class="workspace-actions">${classBuilds(c.job).length > 1 ? '<button data-workspace-detail="builds">Combat build</button>' : ''}${(st.element || JOB_ROLES[c.job] === 'support') ? '<button data-workspace-detail="spellbook">Spellbook</button>' : ''}</div>
    <p>Tactics and farming orders live in the Party monitor on the command deck.</p></div>`;
}
function renderWorkspace() {
  if (!workspaceOpen) return;
  const c = selectedCharacters()[0];
  if (!c || selected.size !== 1) { setWorkspace(false); return; }
  if (inspectedId !== c.id) { workspaceGearFilters=newGearFilters(); statDraft = {}; pendingJob = null; selectedComboSlot = null; selectedBuffSlot = null; inspectedId = c.id; $('workspace-content').scrollTop = 0; }
  if ($('workspace-switcher')) {
    html('workspace-switcher', state.characters.map(unit =>
      `<button type="button" class="workspace-hero-pill ${unit.id === c.id ? 'is-active' : ''}" data-workspace-hero="${unit.id}" aria-pressed="${unit.id === c.id}"><img src="${sprites.portrait(unit)}" alt="" width="20" height="20"><span>${esc(unit.name)}</span></button>`
    ).join(''));
  }
  $('workspace-name').textContent = c.name;
  $('workspace-job').textContent = JOBS[c.job].name + ' · Base ' + c.level + ' · Job ' + c.jobLevel;
  if ($('workspace-portrait').getAttribute('src') !== sprites.portrait(c)) $('workspace-portrait').src = sprites.portrait(c);
  const tabs=$('workspace-tabs');
  if(tabs.dataset.page!==workspacePage) {
    tabs.dataset.page=workspacePage;
    tabs.innerHTML=workspacePages.map(([id,label])=>`<button data-workspace-page="${id}"${id===workspacePage ? ' aria-current="page"' : ''}>${label}</button>`).join('');
  }
  html('workspace-content',({overview:workspaceOverview,gear:workspaceGear,skills:workspaceSkills,stats:workspaceStats,jobs:workspaceJobs})[workspacePage](c));
}
function renderFieldConsole(c) {
  const deployed = Boolean(c?.mapId && c.hp > 0);
  const onField = deployed && c.mapId === renderer.mapId;
  $('field-console').hidden = !deployed;
  for(const button of $('field-hotbar').querySelectorAll('button')){
    button.disabled=!onField;
    if(!onField)button.title='Select one living adventurer on the current map.';
    else button.removeAttribute('title');
  }
  if (!deployed) return;
  if (!onField) {
    html('individual-orders',`<span><strong>${esc(c.name)}</strong><small>${worldActivity(c)}</small></span><button data-world-character="${c.id}">Locate in ${MAPS[c.mapId].name} ↗</button>`);
    return;
  }
  const st = stats(c), map = MAPS[c.mapId];
  const allies = state.characters.filter(a=>c.partyId && a.partyId===c.partyId && a.id!==c.id && a.mapId===c.mapId && a.hp>0 && a.order!=='retreat');
  if (!$('individual-orders').contains(document.activeElement)) {
    html('individual-orders',`<span><strong>${esc(c.name)}</strong><small>${worldActivity(c)} · ${effectiveTactics(c).autoSkill ? 'Auto skills' : 'Manual skills'}</small></span>
      ${allies.length ? `<label><select id="field-support" aria-label="Support party member"><option value="">Support ally</option>${allies.map(a=>`<option value="${a.id}" ${c.supportId===a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>` : ''}
      ${map.boss ? '<button data-individual-order="boss">Attack boss</button>' : '<button data-individual-order="solo">Farm solo</button>'}`);
  }
  $('field-hotbar').querySelector('[data-action="auto-skills"]').setAttribute('aria-label', `Configure auto skills for ${c.name}`);
  $('orders-supplies').setAttribute('aria-label', `Configure field supplies for ${c.name}`);
}
// Orders and Party & Tactics write the same per-adventurer thresholds.
const preferredRestockPotion=(c,type)=>c.potionPriority?.[type]??(type==='hp'?'red_potion':'blue_potion');
// Restock covers every consumable supply, not just the two potions: a character
// that always wants a Movement Speed Potion, an Attack Speed Potion or a Fire
// Converter should be able to top those up in the same basket.
const RESTOCK_BASKET_EFFECTS=['hp','sp','move','haste','weapon'];
const RESTOCK_SLOT_LABELS={hp:'HP potion',sp:'SP potion',move:'Movement speed',haste:'Attack speed',weapon:'Converter'};
function showOrdersSupplies(c) {
  if (!c || !c.mapId || c.mapId !== renderer.mapId || c.hp <= 0 || c.status === 'down') return;
  const t = effectiveTactics(c);
  const hpItem=preferredRestockPotion(c,'hp'),spItem=preferredRestockPotion(c,'sp');
  showModal('Field Supplies', ordersSupplyMarkup({
    hp: { threshold: t.potionAt, count: carriedCount(c,'hp'), note: 'Carried HP Potions', priority:c.potionPriority?.hp, restockItem:hpItem, restockHeld:carriedSupply(c,hpItem) },
    sp: { threshold: t.spPotionAt, count: carriedCount(c,'sp'), note: 'Carried SP Potions', priority:c.potionPriority?.sp, restockItem:spItem, restockHeld:carriedSupply(c,spItem) },
    tools: ordersUtilityToolsMarkup(),
    restock: true, restockReason: restockBlockReason(c),
  }) + modalError, c.name + ' · FIELD ORDERS');
  modal.dataset.page='orders-supplies';
  const utility = modal.querySelector('[data-orders-utility]');
  utility.dataset.owner=c.id;
  syncOrdersSupplyTools();
  utility.addEventListener('click', event=>{
    const auto=event.target.closest('[data-orders-auto]');
    if(auto){
      if(selected.size!==1 || !selected.has(c.id) || c.mapId!==renderer.mapId) { error('Select this adventurer on the current map again.'); return; }
      const item=auto.dataset.ordersAuto;
      if(issue({type:'auto-supply',ids:[c.id],item,enabled:auto.getAttribute('aria-pressed')!=='true'},{quiet:true})) {
        utility.querySelector('[role=status]').textContent=SUPPLY_CATALOG[item].name+' auto-use updated.';
        syncOrdersSupplyTools();
      }
      return;
    }
    const item=event.target.closest('[data-orders-use]')?.dataset.ordersUse;
    if (!item) return;
    if (selected.size !== 1 || !selected.has(c.id) || c.mapId !== renderer.mapId) {
      error('Select this adventurer on the current map again.'); return;
    }
    if (issue({type:'supply-use',ids:[c.id],item}, {quiet:true})) {
      error('');
      utility.querySelector('[role=status]').textContent = SUPPLY_CATALOG[item].name + ' activated.';
      syncOrdersSupplyTools();
    }
  });
  const form = modal.querySelector('#orders-supply-form');
  form.addEventListener('input', ({target})=>{
    if (target.matches('input[type="range"]')) target.parentElement.querySelector('output').value = target.value + '%';
  });
  form.addEventListener('submit', event=>{
    event.preventDefault();
    if (selected.size !== 1 || !selected.has(c.id) || c.mapId !== renderer.mapId) {
      error('Select this adventurer on the current map again.'); return;
    }
    const data = new FormData(form);
    if (issue({type:'field-potion-settings', ids:[c.id], mapId:c.mapId, hp:Number(data.get('hp'))/100, sp:Number(data.get('sp'))/100, hpPriority:data.get('hpPriority'), spPriority:data.get('spPriority')}, {quiet:true,close:true}))
      toast('Auto potion thresholds saved.');
  });
  modal.querySelector('#orders-hp-threshold')?.focus({preventScroll:true});
}
const restockCloudMessage='This restock needs the newer cloud save reader. No Zeny was spent.';
function restockCloudBlocked(c,quote){
  return currentSession?.mode==='cloud'&&expandedTravelPacks&&!skillRankV1&&
    restockNeedsCombinedReader(state.characters,c,quote,potionCarryV1);
}
function restockBlockReason(c){
  if(!c)return 'Select an adventurer before restocking.';
  if(c.hp<=0||c.status==='down')return 'Revive this adventurer before restocking.';
  if(soloActive)return 'Finish or leave the solo encounter before restocking.';
  return '';
}
// From Supplies the quote is a small, modal dialog over the existing list.
let restockPopup=null, restockReturn=null;
function closeRestockPopup({restore=true}={}){
  const back=restockReturn;
  restockReturn=null;pendingRestock=null;
  if(restockPopup?.open)restockPopup.close();
  if(!restore || !back || !modal.open)return;
  if(back.updated){
    const scroll=$('modal-body').scrollTop;
    if(back.orders){
      const c=state.characters.find(unit=>unit.id===back.owner);
      if(c?.mapId&&c.mapId===renderer.mapId&&c.hp>0&&c.status!=='down')showOrdersSupplies(c);
      else{closeModal();return;}
    }
    else bag();
    $('modal-body').scrollTop=scroll;
  }
  (back.button.isConnected?back.button:modal.querySelector(`[data-open-restock="${back.item}"]`)??modal.querySelector(`[data-provision-row="${back.item}"]`))?.focus({preventScroll:true});
}
function renderRestockPopup(title,body,item){
  if(!restockPopup){
    restockPopup=document.createElement('dialog');
    restockPopup.id='item-restock-dialog';
    restockPopup.className='hub-dialog';
    restockPopup.setAttribute('aria-labelledby','item-restock-heading');
    document.body.append(restockPopup);
    restockPopup.addEventListener('cancel',e=>{e.preventDefault();closeRestockPopup();});
    restockPopup.addEventListener('click',e=>{
      if(e.target.closest('[data-modal-action="orders-supply-close"]')){e.stopPropagation();closeRestockPopup();}
    });
  }
  restockPopup.innerHTML=`<header class="restock-identity${item?'':' restock-identity-no-icon'}">${item?`<span>${provisionIcon(SUPPLY_CATALOG[item])}</span>`:''}<div><small>TRAVEL SUPPLIES</small><h2 id="item-restock-heading">${esc(title)}</h2></div></header>${body}`;
  if(!restockPopup.open)restockPopup.showModal();
  return restockPopup;
}
function showPotionRestock(c,item='blue_potion',target=null,message='') {
  const blocked=restockBlockReason(c);
  if(blocked){toast(blocked);return;}
  const limit=expandedTravelPacks?supplyCarryLimit(item):CARRY_LIMIT;
  target??=restockReturn?limit:Math.min(limit,Math.max(20,carriedSupply(c,item)+1));
  let quote=restockQuote(state.inventory,c,item,target,expandedCarry(),expandedTravelPacks);
  if(!quote)return;
  const resumeMap=restockHuntDestination(c);
  const title=restockReturn?`Restock ${SUPPLY_CATALOG[item].name}`:'Restock potions';
  const markup=restockMarkup({item,target,quote,inField:!!c.mapId,message,resumeMap:MAPS[resumeMap]?.name,locked:!!restockReturn});
  let host=modal;
  if(restockReturn)host=renderRestockPopup(title,markup+'<p data-restock-error role="alert"></p>',item);
  else{
    showModal(title,markup+modalError,c.name+' · SUPPLIES');
    modal.dataset.page='potion-restock';
  }
  const issueError=msg=>{if(host===modal)error(msg);else host.querySelector('[data-restock-error]').textContent=msg;};
  const form=host.querySelector('#potion-restock-form');
  if(restockReturn)form.elements.target.focus({preventScroll:true});
  form.querySelector('[data-resume-restock-hunt]')?.addEventListener('click',()=>{
    if(issue({type:'restock-resume',ids:[c.id]},{quiet:true,close:!restockReturn})){if(restockReturn){restockReturn.updated=true;closeRestockPopup();}toast('Hunt resumed.');}
  });
  form.addEventListener('input',()=>{
    quote=restockQuote(state.inventory,c,form.elements.potion.value,Number(form.elements.target.value),expandedCarry(),expandedTravelPacks);
    const summary=form.querySelector('[data-restock-summary]');
    if(quote)summary.innerHTML=restockSummaryMarkup(quote,'',!!restockReturn);
    else summary.textContent='Enter a carry target between 1 and '+(expandedTravelPacks?supplyCarryLimit(form.elements.potion.value):CARRY_LIMIT)+'.';
    form.querySelector('button[type="submit"]').disabled=!quote||!quote.affordable||quote.final===quote.held;
    issueError('');
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const current=state.characters.find(unit=>unit.id===c.id);
    const blocked=restockBlockReason(current);
    if(blocked)return issueError(blocked);
    if(!quote||!form.reportValidity())return;
    const chosen=form.elements.potion.value, amount=Number(form.elements.target.value);
    const fresh=restockQuote(state.inventory,current,chosen,amount,expandedCarry(),expandedTravelPacks);
    if(!fresh)return issueError('Enter a valid carry target.');
    if(fresh.key!==quote.key||!fresh.affordable){
      showPotionRestock(current,chosen,amount,'Supplies changed. Review the updated quote.');return;
    }
    if(fresh.final===fresh.held)return issueError('No supplies can be added for this target.');
    if(restockCloudBlocked(current,fresh))return issueError(restockCloudMessage);
    if(!current.mapId){
      if(issue({type:'supply-restock',ids:[current.id],item:chosen,target:amount,expected:fresh.key},{quiet:true})){
        if(restockReturn)restockReturn.updated=true;
        showPotionRestock(current,chosen,amount,'Restocked.');
      }return;
    }
    if(current.cast?.kind==='retreat')return issueError('Already returning to camp. Restock when you arrive.');
    if(!issue({type:'restock-return',ids:[current.id],mapId:current.mapId},{quiet:true}))return;
    if(current.cast?.kind!=='retreat')return;
    pendingRestock={id:current.id,item:chosen,target:amount,expected:fresh.key,cast:current.cast};
    const waiting=restockMarkup({item:chosen,target:amount,quote:fresh,inField:true,waiting:true,locked:!!restockReturn,
      message:'No Zeny is spent until you reach camp.'});
    if(restockReturn){restockReturn.updated=true;renderRestockPopup(title,waiting+'<p data-restock-error role="alert"></p>',chosen);}
    else $('modal-body').innerHTML=waiting+modalError;
  });
}
// `focus` is the supply the player tapped in the Travel supplies list. The basket
// is the single restock surface, so a per-supply shortcut opens it with that row
// already chosen rather than dropping into a second, differently-shaped form.
function showRestockBasket(c, prior=null, message='', waiting=false, focus=null){
  if(!waiting && restockBlockReason(c)){toast(restockBlockReason(c));return;}
  const limit=id=>expandedTravelPacks || SUPPLY_CATALOG[id]?.seconds ? supplyCarryLimit(id) : CARRY_LIMIT;
  // The basket used to be HP and SP only, so Movement Speed, Attack Speed and the
  // four elemental Converters could never be carried at all - they had to be
  // bought one at a time elsewhere. Every consumable supply gets a slot; the
  // ones a character does not want stay on "Keep as is" and cost nothing.
  const defaults=RESTOCK_BASKET_EFFECTS.map(type=>{
    if(type==='hp'||type==='sp'){
      const item=SUPPLY_CATALOG[focus]?.effect===type ? focus : preferredRestockPotion(c,type);
      return {item,target:limit(item)};
    }
    const item=SUPPLY_CATALOG[focus]?.effect===type ? focus : '';
    return {item,target:item?limit(item):1};
  });
  const rows=prior??defaults, title='Restock potions';
  // Anything the player tapped in the supply list is preselected and scrolled to,
  // so "Restock…" on Red Potion lands on a form that already has Red Potion in it.
  const focusedRow=focus?rows.findIndex((row,i)=>row.item===focus&&RESTOCK_BASKET_EFFECTS[i]):-1;
  // Step pills instead of a bare number box. A carry target is a quantity the
  // player is buying ("how many should they hold"), so it is offered as a row of
  // common sizes with a fine control beside it, rather than asking them to type
  // a number and then re-read a paragraph to find out what it costs.
  const STEPS=[10,25,50];
  const slot=({item,target},i)=>{
    const effect=RESTOCK_BASKET_EFFECTS[i];
    const max=limit(item);
    const options=SUPPLY_IDS.filter(id=>SUPPLY_CATALOG[id].effect===effect);
    const steps=STEPS.filter(n=>n<max).map(n=>
      `<button type="button" class="restock-step" data-restock-set="${i}" data-value="${n}" aria-label="Carry ${n} ${esc(SUPPLY_CATALOG[item||options[0]].name)}">${n}</button>`).join('');
    return `<fieldset class="restock-slot"${item?'':' data-restock-skipped'} data-restock-slot="${i}">
      <legend>${RESTOCK_SLOT_LABELS[effect]}</legend>
      <label class="restock-slot-supply"><span>Supply</span><select name="potion${i}" tabindex="-1" aria-hidden="true" ${waiting?'disabled':''}>
        <option value="" ${item?'':'selected'}>Keep as is</option>
        ${options.map(id=>`<option value="${id}" ${id===item?'selected':''}>${esc(SUPPLY_CATALOG[id].name)}</option>`).join('')}
      </select></label>
      <div class="restock-icon-choices" role="group" aria-label="Choose ${esc(RESTOCK_SLOT_LABELS[effect])}">
        <button type="button" data-restock-choice="${i}" data-item="" aria-pressed="${!item}" ${waiting?'disabled':''}>Keep</button>
        ${options.map(id=>`<button type="button" data-restock-choice="${i}" data-item="${id}" aria-label="${esc(SUPPLY_CATALOG[id].name)}" title="${esc(SUPPLY_CATALOG[id].name)}" aria-pressed="${id===item}" ${waiting?'disabled':''}>${provisionIcon(SUPPLY_CATALOG[id])}<span>${esc(SUPPLY_CATALOG[id].name)}</span></button>`).join('')}
      </div>
      <small class="restock-selected-name" data-restock-selected="${i}">${esc(SUPPLY_CATALOG[item]?.name || 'Keep as is')}</small>
      <div class="restock-stepper">
        <button type="button" class="restock-step" data-restock-nudge="${i}" data-value="-10" ${waiting||!item?'disabled':''} aria-label="Ten fewer">−10</button>
        <label class="restock-target"><span class="sr-only">${!expandedTravelPacks&&effect!=='hp'&&effect!=='sp'?'Shared stock target':'Carry target'}</span>
          <input name="target${i}" type="number" inputmode="numeric" min="1" max="${max}" value="${target}" required ${waiting||!item?'disabled':''}>
          <small>/ <span data-restock-max="${i}">${max}</span></small>
        </label>
        <button type="button" class="restock-step" data-restock-nudge="${i}" data-value="10" ${waiting||!item?'disabled':''} aria-label="Ten more">+10</button>
      </div>
      <div class="restock-fill" data-restock-fill="${i}" role="img" aria-label=""><span></span></div>
      <div class="restock-quickset">${steps}
        <button type="button" class="restock-step restock-step-full" data-restock-set="${i}" data-value="${max}" ${waiting||!item?'disabled':''}>Fill ${max}</button>
      </div>
      <p class="restock-slot-note" data-restock-note="${i}"></p>
    </fieldset>`;
  };
  const markup=`<form id="potion-restock-form" class="${restockReturn?'restock-sheet':'orders-supply-panel'}">
    <div class="restock-intro"><p>Set the desired amount after restocking. HP and SP are packed from shared stock first. ${expandedTravelPacks?'Boosts are packed too.':'Speed potions and converters top up shared stock for auto-use.'}</p>
      <button type="button" class="restock-fillall" data-restock-fillall ${waiting?'disabled':''}>Restock everything to the limit</button></div>
    <div class="restock-slots">${rows.map((row,i)=>slot(row,i).replace('<fieldset class="restock-slot"',`<fieldset class="restock-slot${i===focusedRow?' restock-slot-focus':''}"`)).join('')}</div>
    <div class="restock-total-bar" data-restock-total aria-live="polite"></div>
    <div class="potion-basket-summary" data-restock-summary aria-live="polite"></div>
    ${message?`<p role="status">${esc(message)}</p>`:''}<p data-restock-error role="alert"></p>
    <div class="${restockReturn?'restock-footer':'orders-supply-actions'}"><button type="button" data-modal-action="orders-supply-close">${waiting?'Cancel purchase':'Close'}</button>
    ${!waiting&&restockHuntDestination(c)?'<button type="button" data-resume-restock-hunt>Resume this hunt</button>':''}
    <button type="submit" class="primary" ${waiting?'disabled':''}>${waiting?'Returning to camp…':c.mapId?'Return & restock':'Restock'}</button></div></form>`;
  let host=modal;
  if(restockReturn)host=renderRestockPopup(title,markup);
  else {showModal(title,markup,c.name+' · SUPPLIES');modal.dataset.page='potion-restock';}
  const form=host.querySelector('#potion-restock-form'), alert=form.querySelector('[data-restock-error]');
  const read=()=>rows.map((_,i)=>({item:form.elements['potion'+i].value,target:Number(form.elements['target'+i].value)}));
  const compute=(unit,requested)=>restockBatchQuote(state.inventory,unit,requested.filter(row=>row.item),expandedCarry(),expandedTravelPacks);
  let quote;
  const refresh=()=>{
    const lines=read();
    quote=compute(c,lines);
    for(let i=0;i<lines.length;i++){
      form.elements['target'+i].disabled=waiting||!lines[i].item;
      form.elements['target'+i].max=limit(lines[i].item);
      for(const choice of form.querySelectorAll(`[data-restock-choice="${i}"]`)) choice.setAttribute('aria-pressed',String(choice.dataset.item===lines[i].item));
      form.querySelector(`[data-restock-selected="${i}"]`).textContent=SUPPLY_CATALOG[lines[i].item]?.name || 'Keep as is';
      const maxSpan=form.querySelector(`[data-restock-max="${i}"]`);
      if(maxSpan)maxSpan.textContent=number(limit(lines[i].item));
      const fillButton=form.querySelector(`[data-restock-set="${i}"].restock-step-full`);
      if(fillButton){fillButton.dataset.value=String(limit(lines[i].item));fillButton.textContent='Fill '+number(limit(lines[i].item));}
      form.elements['target'+i].closest('fieldset').toggleAttribute('data-restock-skipped',!lines[i].item);
      for(const button of form.querySelectorAll(`[data-restock-set="${i}"],[data-restock-nudge="${i}"]`)){
        button.disabled=waiting||!lines[i].item;
      }
      const fill=form.querySelector(`[data-restock-fill="${i}"]`);
      if(fill){
        const cap=limit(lines[i].item);
        const held=!expandedTravelPacks&&SUPPLY_CATALOG[lines[i].item]?.seconds?supplyStock(state.inventory,lines[i].item):carriedSupply(c,lines[i].item);
        const after=quote?.lines.find(q=>q.item===lines[i].item)?.final??held;
        const pct=cap>0?Math.min(100,Math.round(after/cap*100)):0;
        fill.querySelector('span').style.inlineSize=pct+'%';
        fill.dataset.full=after>=cap?'true':'false';
        fill.setAttribute('aria-label',`${pct}% of the carry limit`);
        fill.closest('fieldset')?.style.setProperty('--restock-held',String(held));
      }
    }
    // At-a-glance totals: what is being added, what it costs, and whether the
    // player can pay. This is the number they actually care about, so it is not
    // buried under the per-line detail.
    const total=form.querySelector('[data-restock-total]');
    if(total){
      if(!quote){total.innerHTML='<span class="restock-total-idle">Pick at least one supply to see the cost.</span>';}
      else{
        const added=quote.lines.reduce((sum,q)=>sum+(q.final-q.held),0);
        const stock=quote.lines.reduce((sum,q)=>sum+q.fromStock,0);
        const buy=quote.lines.reduce((sum,q)=>sum+q.buy,0);
        total.innerHTML=`<div class="restock-total-figures">
          <div><strong>+${number(added)}</strong><span>supplies</span></div>
          <div><strong>${number(stock)}</strong><span>from stock</span></div>
          <div><strong>${number(buy)}</strong><span>to buy</span></div>
          <div class="restock-total-cost"><strong>${number(quote.cost)}</strong><span>Zeny</span></div></div>
          ${quote.affordable?'':'<p class="restock-short">Short '+number(quote.cost-state.inventory.zeny)+' Zeny. Lower a target or buy the rest later.</p>'}`;
      }
    }
    form.querySelector('[data-restock-summary]').innerHTML=quote?
      quote.lines.map(q=>`<p><strong>${esc(SUPPLY_CATALOG[q.item].name)}</strong>: ${number(q.held)} ${q.shared?'in shared stock':'carried'} → ${number(q.final)} / ${number(q.maxTarget)}. ${q.shared?'':`Pack ${number(q.fromStock)} from shared stock · `}Buy ${number(q.buy)} for ${number(q.cost)} Zeny${q.limited?' · Carry limit':''}</p>`).join('')+
      `<p><strong>Total: ${number(quote.cost)} Zeny</strong>${quote.affordable?'':` · Short ${number(quote.cost-state.inventory.zeny)} Zeny`}</p>`:'<p>Choose a potion and enter a valid carry target.</p>';
    form.querySelector('[type="submit"]').disabled=waiting||!quote?.affordable||!quote.changed;
    alert.textContent='';
  };
  refresh();
  if(waiting)return;
  if(focusedRow>=0){
    const input=form.elements['target'+focusedRow];
    input?.closest('fieldset')?.scrollIntoView?.({block:'nearest'});
    form.querySelector(`[data-restock-set="${focusedRow}"]`)?.focus({preventScroll:true});
  }
  // Quick-set controls. `read()` stays the single source of truth, so these only
  // write into the real inputs and then let refresh() recompute the quote.
  const setTarget=(index,value)=>{
    const input=form.elements['target'+index];
    if(!input||input.disabled)return;
    const item=form.elements['potion'+index].value;
    if(!item)return;
    const max=limit(item);
    input.value=String(Math.max(1,Math.min(max,Math.round(value))));
    refresh();
  };
  form.addEventListener('click',event=>{
    const choice=event.target.closest('[data-restock-choice]');
    if(choice){ const i=Number(choice.dataset.restockChoice), select=form.elements['potion'+i]; select.value=choice.dataset.item; const input=form.elements['target'+i]; input.value=String(Math.min(Number(input.value)||1,limit(select.value))); refresh(); return; }
    const set=event.target.closest('[data-restock-set]');
    if(set){setTarget(Number(set.dataset.restockSet),Number(set.dataset.value));return;}
    const nudge=event.target.closest('[data-restock-nudge]');
    if(nudge){
      const index=Number(nudge.dataset.restockNudge);
      setTarget(index,Number(form.elements['target'+index].value)+Number(nudge.dataset.value));
      return;
    }
    if(event.target.closest('[data-restock-fillall]')){
      // The common case: top every slot up to the carry limit in one action.
      for(let i=0;i<rows.length;i++){
        const item=form.elements['potion'+i].value;
        if(!item)continue;
        form.elements['target'+i].value=String(limit(item));
      }
      refresh();
    }
  });
  form.addEventListener('input',refresh);
  form.addEventListener('change',refresh);
  form.querySelector('[data-resume-restock-hunt]')?.addEventListener('click',()=>{
    if(issue({type:'restock-resume',ids:[c.id]},{quiet:true,close:!restockReturn})){
      if(restockReturn?.orders){closeRestockPopup({restore:false});closeModal();}
      else if(restockReturn){restockReturn.updated=true;closeRestockPopup();}
      toast('Hunt resumed.');
    }
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const current=state.characters.find(unit=>unit.id===c.id),blocked=restockBlockReason(current),lines=read();
    if(blocked){alert.textContent=blocked;return;}
    const fresh=compute(current,lines);
    if(!fresh||!form.reportValidity())return;
    if(fresh.key!==quote?.key||!fresh.affordable){showRestockBasket(current,lines,'Supplies changed. Review the updated quote.');return;}
    if(!fresh.changed||restockCloudBlocked(current,fresh)){alert.textContent=fresh.changed?restockCloudMessage:'There is nothing to add.';return;}
    if(!current.mapId){
      if(issue({type:'supply-restock',ids:[current.id],lines:lines.filter(row=>row.item),expected:fresh.key},{quiet:true})){
        if(restockReturn)restockReturn.updated=true;
        showRestockBasket(current,lines,'Restocked.');
      }
      return;
    }
    if(current.cast?.kind==='retreat'){alert.textContent='Already returning to camp.';return;}
    if(!issue({type:'restock-return',ids:[current.id],mapId:current.mapId},{quiet:true})||current.cast?.kind!=='retreat')return;
    if(restockReturn)restockReturn.updated=true;
    showRestockBasket(current,lines,'No Zeny is spent until you reach camp.',true);
    pendingRestock={id:current.id,lines,expected:fresh.key,cast:current.cast};
  });
}
function syncPotionRestock(){
  if(!pendingRestock || !modal.open || (modal.dataset.page!=='potion-restock'&&!restockPopup?.open))return;
  const p=pendingRestock,c=state.characters.find(unit=>unit.id===p.id);
  if(!c||c.hp<=0||c.status==='down'){
    pendingRestock=null;
    const message='Restock cancelled. No Zeny spent.';
    const content='<p role="alert">'+message+'</p><div class="restock-footer"><button type="button" data-modal-action="orders-supply-close">Close</button></div>';
    if(restockPopup?.open){
      renderRestockPopup('Restock cancelled',content,p.item);
      restockPopup.querySelector('button')?.focus({preventScroll:true});
    }else{
      showModal('Restock cancelled',content,c?c.name+' · SUPPLIES':'SUPPLIES');
      modal.querySelector('[data-modal-action="orders-supply-close"]')?.focus({preventScroll:true});
    }
    return;
  }
  if(c.mapId&&c.cast===p.cast)return;
  pendingRestock=null;
  if(p.lines){
    const again=message=>showRestockBasket(c,p.lines,message);
    if(c.mapId||!completedRetreat(p.cast)){again('Return interrupted. No Zeny spent.');return;}
    if(document.hidden||settling||resumeJob||resumeRetry||!writable||releaseSaving){again('Back at camp. Review the quote to finish restocking.');return;}
    const lines=p.lines.filter(row=>row.item);
    const quote=restockBatchQuote(state.inventory,c,lines,expandedCarry(),expandedTravelPacks);
    if(!quote||quote.key!==p.expected||!quote.affordable){again('Nothing was charged. Review the updated quote.');return;}
    if(restockCloudBlocked(c,quote)){again(restockCloudMessage);return;}
    const ok=issue({type:'supply-restock',ids:[c.id],lines,expected:p.expected},{quiet:true});
    again(ok?'Restocked.':'Nothing was charged. Review the updated quote.');
    return;
  }
  if(c.mapId || !completedRetreat(p.cast)){
    showPotionRestock(c,p.item,p.target,'Return interrupted. No Zeny spent.');return;
  }
  if(document.hidden || settling || resumeJob || resumeRetry || !writable || releaseSaving){
    showPotionRestock(c,p.item,p.target,'Back at camp. Review the quote to finish restocking.');return;
  }
  const quote=restockQuote(state.inventory,c,p.item,p.target,expandedCarry(),expandedTravelPacks);
  if(quote&&restockCloudBlocked(c,quote)){
    showPotionRestock(c,p.item,p.target,restockCloudMessage);return;
  }
  const result=issue({type:'supply-restock',ids:[c.id],item:p.item,target:p.target,expected:p.expected},{quiet:true});
  showPotionRestock(c,p.item,p.target,result?'Restocked.':'Nothing was charged. Review the updated quote.');
}
function syncOrdersSupplyTools() {
  if (!modal.open || modal.dataset.page!=='orders-supplies') return;
  const node=modal.querySelector('[data-orders-utility]');
  const c=state.characters.find(unit=>unit.id===node?.dataset.owner);
  if (!c || !node) return;
  const canUse=Boolean(ready && writable && !settling && !mapTransition && c.mapId && c.mapId===renderer.mapId && c.hp>0 && c.status!=='down' && selected.size===1 && selected.has(c.id));
  for (const row of node.querySelectorAll('[data-orders-utility-item]')) {
    const id=row.dataset.ordersUtilityItem, product=SUPPLY_CATALOG[id], current=supplyBuff(c,product.effect) ? c.supplyBuffs[product.effect] : null, count=fieldUtilityCount(c,id);
    const availability=row.querySelector('small'), button=row.querySelector('[data-orders-use]');
    const remaining=current ? Math.ceil(current.remaining) : 0;
    const detail=current?.item===id ? 'Active · '+remaining+'s remaining' :
      current ? SUPPLY_CATALOG[current.item].name+' active · '+remaining+'s' : count ? count+(expandedTravelPacks?' carried':' in shared stock') : expandedTravelPacks?'None packed':'Out of stock';
    if (availability.textContent!==detail) availability.textContent=detail;
    button.disabled=!canUse || !count || Boolean(current);
    const auto=row.querySelector('[data-orders-auto]');
    if(auto){
      const enabled=c.autoSupply?.[product.effect]===id;
      auto.setAttribute('aria-pressed',String(enabled));
      auto.textContent=enabled?'Auto on':'Auto off';
      auto.disabled=!canUse;
    }
  }
}
function advanceJob(id = [...selected][0]) {
  const c = state.characters.find(v => v.id === id);
  if (!c) return;
  selected = new Set([c.id]);
  const choices = jobChoices(c.job), gate = promotionLevel(c.job), first = c.job === 'novice';
  if (!choices.length) {
    showCharacterModal('job', c, JOBS[c.job].name, `<div class="milestone-note">${jobLineage(c.job).join(' → ')}</div><h3>${JOBS[c.job].skill}</h3><p>${JOBS[c.job].description}</p>`, 'TRANSCENDENT JOB');
    return;
  }
  const trainingHint = c.jobLevel >= gate && c.level >= promotionRequirement(c.job).baseLevel ? promotionTrainingHint(c) : '';
  const catchUpHint=c.job!=='novice'&&c.jobLevel<JOBS[c.job].jobLevelCap
    ?(jobCatchUpReady()?'After promoting early, select Earlier-job catch-up in Skills to earn the missing levels. Current-job EXP pauses while catching up.':'A compatible session is required for early promotion; otherwise reach the job cap first.'):'';
  showCharacterModal('job', c, first ? 'Choose a new beginning.' : 'Advance your calling.', `<p>${esc(c.name)} · ${JOBS[c.job].name} · Job Lv. ${c.jobLevel} / ${gate}</p><p>Reach Job Lv. ${gate}${promotionRequirement(c.job).baseLevel > 1 ? ` and Base Lv. ${promotionRequirement(c.job).baseLevel}` : ''} to advance. Keep your equipment. Your new job begins at Job Lv. 1.</p>${trainingHint ? `<p>${esc(trainingHint)}</p>` : ''}${catchUpHint ? `<p>${esc(catchUpHint)}</p>` : ''}<form id="job-form"><div class="modal-grid">${choices.map(([key, job]) => `<label class="choice-card"><input type="radio" name="job" value="${key}" required><img class="job-preview" src="${sprites.portrait({ ...c, job: key })}" alt=""><span class="tiny"> ${job.role}</span><strong>${job.name}</strong><p>${job.description}</p></label>`).join('')}</div>${modalError}<div class="modal-footer"><span>Each adventurer chooses independently.</span><button type="submit" class="primary" ${c.jobLevel < gate || c.level < promotionRequirement(c.job).baseLevel || c.hp <= 0 || c.status === 'down' || c.cast?.kind === 'retreat' ? 'disabled' : ''}>Choose job <span>✧</span></button></div></form>`, first ? 'NOVICE → FIRST JOB' : (JOBS[c.job].parent ? 'SECOND JOB → TRANSCENDENT' : 'FIRST JOB → SECOND JOB'));
  $('job-form').onsubmit = event => { event.preventDefault(); const job = new FormData(event.currentTarget).get('job'); issue({ type: 'promote', job, ids: [c.id] }, { close: true }); };
}
function recruit() {
  if (state.characters.length >= rosterLimit(state)) {
    showModal('Make room for another story.', `<p>Your adventurers begin with two Novices and can grow to five. Complete these milestones to unlock additional roster slots.</p>${rosterMilestoneMarkup()}<p style="margin-top:12px">Each completed hunt unlocks one slot; previously earned slots are preserved. Every new adventurer arrives as a Lv. 1 Novice.</p>`, 'GROWTH'); return;
  }
  showModal('A new adventurer arrives.', `<p>A fresh start, a new role, another possibility for your party. Your recruit begins as a Novice.</p><form id="recruit-form"><label class="form-label" for="recruit-name">Adventurer name</label><input id="recruit-name" name="name" type="text" maxlength="20" placeholder="Give them a name" required><label class="form-label" for="recruit-sex">Appearance</label><select name="sex" id="recruit-sex"><option value="m">Male</option><option value="f">Female</option></select>${modalError}<div class="modal-footer"><span>Free to recruit · ${state.characters.length + 1}/${rosterLimit(state)} unlocked slots</span><button class="primary">Join the roster <span>+</span></button></div></form>`);
  $('recruit-form').onsubmit = event => { event.preventDefault(); const data = new FormData(event.currentTarget); if (issue({ type: 'recruit', name: data.get('name'), sex: data.get('sex') }, { close: true })) selected = new Set([state.characters.at(-1).id]); renderUI(); };
}
function attributes(pendingDraft={}) {
  const c = selectedCharacters()[0], draft = {...pendingDraft};
  if (!c || selected.size !== 1) return;
  const attributeCap = attributeCapForLevel(c.level), baseCap = baseStatCapForLevel(c.level);
  showCharacterModal('stats', c, c.name + '’s attributes', `<p>Base Lv. ${c.level} / ${MAX_BASE_LEVEL} · Renewal status point progression (cap ${baseCap} base per attribute). Job changes preserve your build.</p>
    <div id="modal-ro-substats" class="workspace-meter-list ro-substats-grid"></div><div id="modal-card-caps"></div>
    <div class="attribute-rows">${Object.entries(ATTRIBUTES).map(([id, stat]) => `<div class="inventory-row ro-stat-row"><div><div class="ro-stat-head"><strong>${id.toUpperCase()} · ${stat.name}</strong><span class="stat-cost-pill" id="stat-cost-${id}"></span></div><p>${esc(stat.effect)}</p></div><div class="stat-stepper"><button data-stat="${id}" data-step="-1" aria-label="Decrease ${stat.name}">−</button><output id="stat-${id}"></output><button data-stat="${id}" data-step="1" aria-label="Increase ${stat.name}">+</button><button data-stat="${id}" data-step="5" class="step-five" aria-label="Quick-step ${stat.name} +5">+5</button></div></div>`).join('')}</div>
    <p id="stat-preview" aria-live="polite"></p><div class="modal-footer"><strong id="stat-remaining"></strong><button id="auto-sheet-stats" type="button">Auto Stat Allocation</button><button id="train-stats" class="primary">Train attributes</button></div>${modalError}`, 'CHARACTER BUILD');
  const refresh = () => {
    const planned = { ...c.attributes };
    for (const [id, amount] of Object.entries(draft)) planned[id] = (planned[id] || 0) + amount;
    const future = { ...c, attributes: planned }, remaining = availablePoints(future), st = stats(future);
    const castInfo = roCastReadout(st);
    $('modal-card-caps').innerHTML=bossCardDamageMarkup(st.ordinary);
    $('modal-ro-substats').innerHTML = [
      ['HP / SP', `${number(st.hp)} / ${number(st.sp)}`],
      ['ATK', `${st.combatAtk} (combat scale ×${Number(st.damageScale.toFixed(2))})`],
      ['MATK', `${st.combatMatk} (combat scale ×${Number(st.damageScale.toFixed(2))})`],
      ['DEF', `${st.softDef} + ${st.hardDef} (${st.def})`],
      ['MDEF', `${st.softMdef} + ${st.hardMdef} (${st.mdef})`],
      ['HIT / FLEE', `${st.hitScore} / ${st.fleeScore}+${st.perfectDodge}`],
      ['CRIT', `${Math.round(st.crit * 100)}%`],
      ['ASPD', `${st.aspd} / ${st.maxAspd}`],
      ['Cast Time', castInfo.badge],
    ].map(([label, val]) => `<div><small>${esc(label)}</small><strong>${esc(val)}</strong></div>`).join('');
    for (const [id] of Object.entries(ATTRIBUTES)) {
      const added = planned[id] || 0;
      const ro = st.roAttributes[id];
      $('stat-' + id).value = `${ro.base}${ro.bonus ? `+${ro.bonus}` : ''}${added > attributeCap ? ` (${added - attributeCap} saved for Lv. 99)` : ''}`;
      $('stat-cost-' + id).textContent = added >= attributeCap ? `MAX ${baseCap}` : `Cost ${ro.nextCost}`;
    }
    for (const button of $('modal-body').querySelectorAll('[data-stat]')) {
      const id = button.dataset.stat, val = planned[id] || 0, step = Number(button.dataset.step);
      if (step < 0) {
        button.disabled = c.status === 'down' || !draft[id];
      } else {
        const effStep = Math.min(step, attributeCap - val);
        const cost = effStep > 0 ? statRangeCost(val, effStep) : Infinity;
        button.disabled = c.status === 'down' || effStep <= 0 || remaining < cost;
      }
    }
    $('stat-remaining').textContent = remaining + ' points available';
    $('stat-preview').textContent = `${formatHp(st.hp)} HP · ${st.sp} SP · ${st.atk} ATK · ${st.matk} MATK · ${st.def} DEF · ${st.mdef} MDEF · ASPD ${st.aspd}/${st.maxAspd} (${st.interval.toFixed(2)}s) · ${castInfo.badge} · ${Math.round(st.crit * 100)}% crit`;
    $('train-stats').disabled = c.status === 'down' || !Object.keys(draft).length;
    $('auto-sheet-stats').disabled = c.status === 'down' || !statAllocationReview(c,draft);
  };
  for (const button of $('modal-body').querySelectorAll('[data-stat]')) button.onclick = () => {
    const id = button.dataset.stat, step = Number(button.dataset.step);
    const cur = (c.attributes?.[id] || 0) + (draft[id] || 0);
    const actualStep = step > 0 ? Math.max(0, Math.min(step, attributeCap - cur)) : Math.max(step, -(draft[id] || 0));
    if (!actualStep) return;
    draft[id] = (draft[id] || 0) + actualStep;
    if (!draft[id]) delete draft[id];
    refresh();
  };
  $('train-stats').onclick = () => {
    if (issue({type:'allocate', ids:[c.id], points:draft}, {close:true, quiet:true})) toast(c.name + ' trained attributes.');
  };
  $('auto-sheet-stats').onclick=()=>openStatAllocationReview(c,{source:'sheet',draft});
  refresh();
}
function equipment() {
  const c = selectedCharacters()[0]; if (!c || selected.size !== 1) return toast('Select one adventurer to manage equipment.');
  const items = Object.keys(EQUIPMENT).map(id => ({ id, card:null, rank:0, cardStars:0, count:state.inventory.equipment[id] || 0 }));
  for (const [key, count] of Object.entries({...state.inventory.socketed,...state.inventory.rankedSocketed})) {
    if (count > 0) { const {item:id,card,rank,cardStars} = gearVariant(key); items.push({id,card,rank,cardStars,count}); }
  }
  const equipped = c.card ? esc(cardSocketLabel(c.card,c.cardStars || 0)) : 'Empty socket';
  const stock = items.map(({ id, card, rank, cardStars, count }) => {
    const worn = c.equipment === id && (c.card || null) === card && (c.cardStars || 0) === cardStars && (c.refine || 0) === rank;
    return `<div class="inventory-row"><div><strong>${rank ? '+' + rank + ' ' : ''}${EQUIPMENT[id].name}${card ? ' · ' + esc(cardSocketLabel(card,cardStars)) : ''}</strong><p>${EQUIPMENT[id].description}</p></div><button data-equip="${id}" data-rank="${rank}" data-card="${card || ''}" data-card-stars="${cardStars}" ${!canEditFieldLoadout(c) || worn || (id !== 'training' && !count) ? 'disabled' : ''}>${worn ? 'Equipped' : id === 'training' ? 'Equip' : 'Equip · ' + count}</button></div>`;
  }).join('');
  const rank = c.refine || 0;
  showCharacterModal('gear', c, `${c.name}’s equipment`, `<div class="sheet-gear-lead"><p>Manage ${esc(c.name)}’s equipment slots and relics.</p><button type="button" data-sheet-refine>Refine</button></div>
    <h3>Character Equipment Slots</h3>${gearLoadout(c)}
    <details class="relic-divider"><summary>Insignia &amp; Relic Slot</summary><p class="tiny muted">Passive emblem carried alongside your equipment (forged from field materials or dropped by MVPs).</p>
    ${stock}
    <h3>${rank ? '+' + rank + ' ' : ''}${EQUIPMENT[c.equipment].name} · ${c.equipment === 'training' ? 'No socket' : equipped}</h3>
    <details><summary>Insignia cards</summary>${cardRows(c)}${c.card ? `<button data-socket="" ${c.mapId ? 'disabled' : ''}>Remove card</button>` : ''}</details></details>${modalError}`);
}
function relicRefinement(c){
  if(!c||c.equipment==='training'||!EQUIPMENT[c.equipment])return '';
  const rank=c.refine||0,cost=REFINEMENT[rank+1];
  const material=cost&&(cost.material||EQUIPMENT[c.equipment].refineMaterial);
  const ore=material?(state.inventory.materials[material]||0):0;
  const enabled=cost&&!c.mapId&&c.status!=='down'&&ore>=cost.ore&&state.inventory.zeny>=cost.zeny;
  return `<details class="camp-panel relic-refinement"><summary>Refine equipped insignia</summary>
    <strong>${esc(EQUIPMENT[c.equipment].name)} · +${rank}</strong>
    ${cost?`<p>+2 ATK · +1 DEF · ${number(ore)}/${cost.ore} ${esc(material)} · ${number(cost.zeny)} Zeny</p>
    <button type="button" data-refine="${rank+1}" data-relic-wearer="${esc(c.id)}" ${enabled?'':'disabled'}>Refine insignia to +${rank+1}</button>`:'<p>Maximum refinement · +10 ATK and +5 DEF</p>'}</details>`;
}
function gearInstanceTitle(instance) {
  const item=GEAR_ITEMS[instance.itemId],prefix=instance.refine?`+${instance.refine} `:'';
  return prefix+item.name;
}
function gearBaseDetails(item) {
  const fields=item.slot==='weapon'?[`ATK ${item.atk||0}`,item.matk?`MATK ${item.matk}`:'',`Weapon Lv.${item.weaponLevel}`,`Range ${item.range||1}`,`${item.slots} slot${item.slots===1?'':'s'}`]:[`DEF ${item.def||0}`,`Armor Lv.${item.armorLevel}`,`${item.slots} slot${item.slots===1?'':'s'}`];
  for(const [key,label] of [['str','STR'],['agi','AGI'],['vit','VIT'],['int','INT'],['dex','DEX'],['luk','LUK'],['mdef','MDEF'],['hp','HP'],['sp','SP']])if(item[key])fields.push(`${label} +${item[key]}`);
  if(item.slot==='footwear'&&item.walkSpeedPct)fields.push(`Walk speed +${item.walkSpeedPct}%`);
  fields.push(traitText(item,SKILLS));
  if(item.blindRes)fields.push(`Blind Resist ${item.blindRes}%`);
  fields.push(`Weight ${item.weight}`,(item.equipLevel||0)>80?'Combat loot · not sold at camp':`Buy ${number(item.buy)}z`);if(item.equipLevel)fields.push(`Base Lv.${item.equipLevel}+`);fields.push(item.refineable?'Refineable':'Not refineable');return fields.filter(Boolean).join(' · ');
}
function gearAffixText(instance) {
  const enchanted=instance&&appliedEnchantStats(GEAR_ITEMS[instance.itemId],instance);
  if(enchanted&&Object.keys(enchanted).length){
    const extra={healingReceivedPct:'Healing received',rangedDamagePct:'Ranged damage',meleePhysicalDamagePct:'Melee damage',hpPct:'Max HP',defPct:'DEF'};
    return Object.entries(enchanted).map(([id,v])=>`${SET_STAT_LABELS[id]||extra[id]||id} +${v}${statSuffix(id)}`).join(' · ');
  }

  return instance.affixes?.length?'Old roll (inactive)':'';
}
function gearLoadout(c) {
  c.gear ||= {};
  return `<div class="gear-sheet">${Object.entries(characterGearSlots(c.job)).map(([slot,label])=>{
    const equipped=c.gear[slot],item=equipped?GEAR_ITEMS[equipped.itemId]:null;
    const blocked=slot==='shield'&&shieldEquipBlock(c);
    const available=!blocked&&(state.inventory.gearItems||[]).some(instance=>gearFitsSlot(GEAR_ITEMS[instance.itemId],slot)&&canEquipGear(c.job,instance.itemId,c.level));
    const cardTags = (equipped?.cards || []).map((cid,index) => `<span class="card-pill"><img src="${esc(CARDS[cid]?.icon || '')}" alt="" width="14" height="14"> ${esc(cardSocketLabel(cid,equipped.cardStars?.[index] || 0))}</span>`).join(' ');
    return `<section class="gear-slot"><div class="gear-slot-heading"><span class="eyebrow">${esc(label)}</span>${item&&gearIconPath(item)?`<img class="gear-icon" src="${esc(gearIconPath(item))}" alt="" width="24" height="24" loading="lazy">`:''}<strong>${equipped?esc(gearInstanceTitle(equipped)):'Empty'}</strong>${item?`<span class="gear-stat-line">${esc(gearBaseDetails(item))}${gearAffixText(equipped)?` · ${esc(gearAffixText(equipped))}`:''}</span>${cardTags}<button class="text-button" data-gear-unequip="${slot}" ${!canEditFieldLoadout(c)?'disabled':''}>Unequip</button>`:''}
      ${blocked?`<small>${esc(blocked)}</small>`:available||item?`<button type="button" data-sheet-gear-slot="${esc(slot)}" aria-label="Manage ${esc(label)} gear">Manage gear</button>`:''}</div></section>`;
  }).join('')}${gearSetSummary(c)}</div>`;
}
// The sets a character is wearing right now, and what each still needs. Sets are the only
// place this game grants a bonus for wearing a *combination*, so it must be visible.
function gearSetSummary(c) {
  const active = activeGearSets(c);
  const partial = ALL_GEAR_SETS.filter(set => !active.includes(set)
    && Object.keys(c.gear || {}).some(slot => set.slots.includes(slot)
      && set.items.includes(gearSetPieceId(GEAR_ITEMS[c.gear[slot]?.itemId]))));
  if (!active.length && !partial.length) return '';
  const row = (set, done) => {
    const worn = new Set(Object.values(c.gear || {}).map(instance => gearSetPieceId(GEAR_ITEMS[instance?.itemId])));
    const count = set.items.filter(id => worn.has(id)).length;
    const missing = set.items.filter(id => !worn.has(id)).map(gearSetPieceName);
    return `<div class="gear-set ${done ? 'is-active' : ''}"><strong>${esc(set.name)}</strong>
      <small>${done ? 'Active' : `${count}/${set.items.length} worn${missing.length ? '' : ' · requirement not met'}`} · ${esc(setBonusText(set))}${setUnmodelledText(set) ? ` · ${esc(setUnmodelledText(set))}` : ''}${setGatesText(set) ? ` · ${esc(setGatesText(set))}` : ''}</small>
      ${missing.length ? `<small>Missing: ${esc(missing.join(', '))}</small>` : ''}</div>`;
  };
  return `<section class="gear-sets"><h4>Gear sets</h4>${active.map(set => row(set, true)).join('')}${partial.map(set => row(set, false)).join('')}</section>`;
}
function cardSocketLabel(id,stars) {
  return `${CARDS[id]?.name || id} · ${cardStarLabel(stars)}`;
}
function cardStarEffectText(id,stars) { return rankedCardDescription(CARDS[id],id,stars); }
function cardUpgradeControls(id,stars) {
  if(!allowCardMutation())return '<small class="muted">Connect to cloud save to upgrade.</small>';
  const quote = cardUpgradeQuote(state.inventory,id,stars);
  if (!quote) return '<small class="muted">Maximum rank</small>';
  const {ready,next,cost,available} = quote, material = `${cost} extra 0★ ${cost === 1 ? 'copy' : 'copies'}`;
  return `<details class="card-star-upgrade">
    <summary>Upgrade to ${cardStarLabel(next)} · ${material}</summary>
    <p><strong>${cardStarLabel(stars)}:</strong> ${esc(cardStarEffectText(id,stars))}</p>
    <p><strong>${cardStarLabel(next)}:</strong> ${esc(cardStarEffectText(id,next))}</p>
    <small class="muted">Upgrades one loose ${cardStarLabel(stars)} copy and uses ${material} of this card (${number(available)} available). Socketed cards and combo bonuses stay unchanged.</small>
    <button type="button" data-card-upgrade="${esc(id)}" data-card-stars="${stars}" ${ready ? '' : 'disabled'}>Confirm ${cardStarLabel(next)}</button>
  </details>`;
}
function cardRows(character, {ownedOnly=false} = {}) {
  const ids = visibleCardIds(character).filter(id=>!ownedOnly || looseCardTotal(id)>0);
  if (ownedOnly && !ids.length) return '<p class="muted">No loose cards in your bag yet. Visit the Codex to browse all cards.</p>';
  return `<div class="ro-card-grid${ownedOnly ? ' card-star-grid' : ''}">${ids.map(id => [id,CARDS[id]]).map(([id,card]) => {
    const stacks = looseCardStacks(state.inventory,id), count = stacks.reduce((sum,stack)=>sum+stack.count,0);
    const habitat = Object.values(MAPS).filter(map => map.monster === id || map.alternateMonster === id || map.miniBoss === id || map.species?.includes(id) || map.retinue?.includes(id) || map.zones?.some(zone => zone.kind === id)).map(map => map.name).join(', ');
    const socketed = character?.card === id;
    return `<article class="ro-card-tile ${count > 0 ? 'is-owned' : 'is-empty'} ${socketed ? 'is-socketed' : ''}">
      <div class="ro-card-frame">
        <img src="${esc(card.art)}" alt="${esc(card.name)} illustration" loading="lazy">
        <span class="ro-card-qty">${number(count)} loose</span>
      </div>
      <div class="ro-card-meta">
        <div class="ro-card-title-row"><img class="gear-icon" src="${esc(card.icon)}" alt="" width="18" height="18"><strong>${esc(card.name)}</strong></div>
        ${stacks.length ? `<div class="card-star-stacks">${stacks.map(({stars,count}) => {
          const equipped = socketed && (character.cardStars || 0) === stars;
          return `<div class="card-star-stack"><strong>${cardStarLabel(stars)} · ×${number(count)}</strong><p>${esc(cardStarEffectText(id,stars))}</p>
          ${ownedOnly ? cardUpgradeControls(id,stars) : ''}
          ${character ? `<button type="button" data-socket="${esc(id)}" data-card-stars="${stars}" ${character.mapId || equipped || character.equipment === 'training' ? 'disabled' : ''}>${equipped ? 'Socketed' : 'Socket ' + cardStarLabel(stars)}</button>` : ''}</div>`;
        }).join('')}</div>` : `<p>${esc(cardStarEffectText(id,socketed ? character.cardStars || 0 : 0))}</p>`}
        ${habitat ? `<small class="muted">${esc(habitat)}</small>` : ''}
      </div>
    </article>`;
  }).join('')}</div>`;
}
const EXPEDITION_GOALS = [
  'Deploy both starting Novices',
  'Reach Novice Job Lv. 10 with both',
  'Choose both first jobs',
  'Form a party and carry 5+ potions each',
  'Defeat 35 enemies in Payon Forest',
  'Recruit the third Novice',
];
function renderExpeditionGoals() {
  const step = Math.max(0, Math.min(6, state.milestones.expeditionStep || 0));
  const goals=$('expedition-goals');
  const toggle=$('detail-toggle');
  goals.hidden=toggle.hidden=step===6;
  if(goals.hidden){
    document.body.classList.remove('detail-open');
    toggle.setAttribute('aria-expanded','false');
    html('expedition-goals','');
    return;
  }
  const pips = EXPEDITION_GOALS.map((_, idx) => `<i class="${idx < step ? 'complete' : idx === step ? 'current' : ''}"></i>`).join('');
  const rows = EXPEDITION_GOALS.map((label, index) => `<li class="${index < step ? 'complete' : index === step ? 'current' : ''}"><span>${index < step ? '✓' : index + 1}</span>${label}</li>`).join('');
  const action = ['Deploy starting pair', 'Continue farming', 'Choose a first job', 'Prepare party & supplies', 'Hunt in Payon Forest', 'Recruit a Novice'][step];
  const activeGoal = `<div class="goals-current"><span>${step + 1}</span><span>${EXPEDITION_GOALS[step]}</span></div><button class="goal-next" data-goal-next="">${action} <span>↗</span></button>`;
  // Attribute must serialize exactly as innerHTML reads it back, otherwise the
  // 500ms re-render detaches the button under a pending click.
  html('expedition-goals', `<div class="goals-heading"><span class="eyebrow">EXPEDITION GOALS</span><span>${step}/6</span></div><div class="goals-pips" aria-hidden="true">${pips}</div>${activeGoal}<details class="goals-drawer"${goalsExpanded ? ' open=""' : ''}><summary>All 6 expedition steps</summary><ol>${rows}</ol></details>`);
}
function takeGoalAction() {
  const step = Math.max(0, Math.min(6, state.milestones.expeditionStep || 0));
  const starters = state.characters.filter(c => ['c1', 'c2'].includes(c.id));
  if (step === 0) { selected = new Set(['c1', 'c2']); deployment(); }
  else if (step === 1) {
    const deployed = starters.find(c => c.mapId);
    if (deployed) { selected = new Set(starters.map(c => c.id)); switchMap(deployed.mapId); }
    else { selected = new Set(['c1', 'c2']); deployment(); }
  } else if (step === 2) {
    const ready = starters.find(c => c.job === 'novice' && c.jobLevel >= 10 && c.status !== 'down' && c.cast?.kind !== 'retreat');
    if (ready) advanceJob(ready.id); else toast('A living Novice at Job Lv. 10 can choose a first job.');
  } else if (step === 3) {
    const party = state.parties.find(p => state.characters.filter(c => c.partyId === p.id).length >= 2);
    if (!party) partyCreate();
    else if (state.characters.filter(c => c.partyId === party.id).some(c => carriedCount(c,'hp') < 5)) shop();
    else deployment(renderer.mapId, party.id);
  } else if (step === 4) {
    const party = state.parties.find(p => state.characters.filter(c => c.partyId === p.id).length >= 2);
    selected = new Set([party?.leaderId || starters[0]?.id || state.characters[0]?.id].filter(Boolean)); switchMap('forest'); deployment('forest', party?.id);
  } else if (step === 5) recruit();
}
function worldActivity(c) {
  return ({ down: 'Defeated', retreating: c.cast?.kind === 'retreat' ? `Returning · ${c.cast.remaining.toFixed(1)}s` : 'Returning', fighting: 'Fighting', moving: 'Repositioning', holding: 'Holding', searching: 'Hunting', farming: 'Farming', camp: 'At camp' })[c.status] || c.status;
}
function assignmentName(c) {
  return ({ balanced: 'Balanced', experience: 'Training', materials: 'Gathering' })[c.assignment] || c.assignment;
}
const monitorViews = [['fields','By field'],['roster','By adventurer'],['alerts','Needs attention']];
function characterAlerts(c) {
  const alerts = [];
  if (c.status === 'down') alerts.push(c.mapId ? 'Defeated · revive from the roster' : 'Defeated · recover at camp');
  if (c.mapId && c.hp / stats(c).hp <= 0.3) alerts.push('Low health');
  if (c.mapId && carriedCount(c,'hp') <= 2) alerts.push(carriedCount(c,'hp') ? 'Supplies running low' : 'No potions remaining');
  if (eligibleForJobNotice(c)) alerts.push('Job advancement available');
  return alerts;
}
function monitorUnit(c) {
  return `<article class="monitor-unit" data-monitor-unit="${c.id}">
    <div class="monitor-unit-head"><img src="${sprites.portrait(c)}" alt=""><div><strong>${esc(c.name)}</strong><small data-monitor-job></small></div></div>
    <div class="monitor-unit-state"><span data-monitor-location></span><span data-monitor-status></span></div>
    <div class="monitor-bars" aria-hidden="true"><div class="monitor-bar-track is-hp"><i data-monitor-hp-bar style="width:100%"></i></div><div class="monitor-bar-track is-sp"><i data-monitor-sp-bar style="width:100%"></i></div></div>
    <div class="monitor-unit-meters"><span data-monitor-hp></span><span data-monitor-sp></span><span data-monitor-potions></span><span data-monitor-kills></span></div>
    <p class="monitor-warnings" data-monitor-warnings></p>
    <div class="detail-actions"><button data-world-character="${c.id}">Locate</button><button data-workspace-unit="${c.id}">Manage</button></div>
  </article>`;
}
function updateMonitor() {
  const content = $('monitor-content'), view = content.dataset.view;
  const alertCount = state.characters.filter(c => characterAlerts(c).length).length;
  $('monitor-deployed').textContent = `${state.characters.filter(c => c.mapId).length} / ${state.characters.length}`;
  $('monitor-active').textContent = new Set(state.characters.map(c => c.mapId).filter(Boolean)).size;
  $('monitor-alerts').textContent = alertCount;
  $('monitor-alerts')?.parentElement?.classList.toggle('has-alert', alertCount > 0);
  if ($('monitor-kills')) $('monitor-kills').textContent = number(state.characters.reduce((sum, c) => sum + (c.kills || 0), 0));
  if ($('monitor-clear')) $('monitor-clear').hidden = alertCount > 0;
  for (const row of content.querySelectorAll('[data-monitor-unit]')) {
    const c = state.characters.find(unit => unit.id === row.dataset.monitorUnit), st = stats(c), warnings = characterAlerts(c);
    const group = row.closest('[data-monitor-field]');
    if (view === 'fields' && group?.dataset.monitorField !== (c.mapId || 'camp')) {
      const targetGroup = content.querySelector(`[data-monitor-field="${c.mapId || 'camp'}"]`);
      (targetGroup?.querySelector('.world-map-units') || targetGroup)?.append(row);
    }
    row.hidden = view === 'alerts' && !warnings.length;
    row.classList.toggle('has-warning', warnings.length > 0);
    if (row.hidden) continue;
    const party = state.parties.find(p => p.id === c.partyId);
    const hpPct = Math.max(0, Math.min(100, Math.round(c.hp / Math.max(1, st.hp) * 100)));
    const spPct = Math.max(0, Math.min(100, Math.round(c.sp / Math.max(1, st.sp) * 100)));
    const hpBar = row.querySelector('[data-monitor-hp-bar]'), spBar = row.querySelector('[data-monitor-sp-bar]');
    if (hpBar) hpBar.style.width = hpPct + '%';
    if (spBar) spBar.style.width = spPct + '%';
    const readouts = { job:`${JOBS[c.job].name} · Lv. ${c.level}`,
      location:c.mapId ? MAPS[c.mapId].name : 'Town',
      status:[worldActivity(c), c.mapId ? assignmentName(c) : null, party ? party.name : 'Independent'].filter(Boolean).join(' · '),
      hp:`HP ${formatHp(c.hp)}/${formatHp(st.hp)}`, sp:`SP ${Math.floor(c.sp)}/${st.sp}`,
      potions:`${carriedCount(c)} potions`, kills:`${number(c.kills)} kills`, warnings:warnings.join(' · ') };
    for (const [key,value] of Object.entries(readouts)) {
      const node = row.querySelector('[data-monitor-' + key + ']');
      if (node && node.textContent !== value) node.textContent = value;
    }
  }
  for (const group of content.querySelectorAll('[data-monitor-field]')) {
    const populated = !!group.querySelector('[data-monitor-unit]:not([hidden])');
    group.classList.toggle('is-populated', populated && group.dataset.monitorField !== 'camp');
    group.querySelector('.world-empty').hidden = populated;
  }
}
function worldOverview(view = 'fields') {
  const tabs = monitorViews.map(([id,label])=>`<button data-monitor-view="${id}" ${id === view ? 'aria-current="page"' : ''}>${label}</button>`).join('');
  const units = state.characters.map(monitorUnit).join('');
  const groups = view === 'fields' ? [...Object.values(MAPS).filter(m=>m.id===renderer.mapId || state.characters.some(c=>c.mapId===m.id)), {id:'camp',name:'Town',tier:'SANCTUARY · CAMP'}].map(map =>
    `<section class="world-map-group" data-monitor-field="${map.id}">
      <div class="world-map-banner">
        ${map.id !== 'camp' ? `<img class="world-map-banner-art" src="${mapPreview(map.id)}" alt="" loading="lazy">` : ''}
        <div class="world-map-heading">
          <div class="world-map-title-group">
            ${map.monster ? `<img class="world-map-mob" src="${sprites.monsterPortrait(map.monster)}" alt="">` : ''}
            <div><strong>${esc(map.name)}</strong><small>${esc(map.tier || 'Town Sanctuary')}</small></div>
          </div>
          ${map.id !== 'camp' ? `<button data-world-map="${map.id}">View map ↗</button>` : ''}
        </div>
      </div>
      <div class="world-map-units"><p class="world-empty">No adventurers here</p></div>
    </section>`
  ).join('') + units : units;
  showModal('World overview',`<p class="world-location">Current map <strong>${esc(MAPS[renderer.mapId].name)}</strong></p><div class="monitor-summary">
      <div><small>Deployed</small><strong id="monitor-deployed"></strong></div>
      <div><small>Active Fields</small><strong id="monitor-active"></strong></div>
      <div><small>Needs Attention</small><strong id="monitor-alerts"></strong></div>
      <div><small>Total Kills</small><strong id="monitor-kills"></strong></div>
    </div>
    <nav class="sheet-tabs" aria-label="Monitoring views">${tabs}</nav>
    <div id="monitor-content" class="world-overview" data-view="${view}">${view === 'alerts' ? '<p id="monitor-clear">No alerts for your adventurers.</p>' : ''}${groups}</div>`, 'LIVE EXPEDITIONS', { hub: 'world' });
  modal.classList.add('monitor-dialog'); modal.scrollTop = 0;
  updateMonitor();
  modal.querySelector('[aria-current="page"]')?.focus({preventScroll:true});
}
function spellbook() {
  const c = selectedCharacters()[0], current = spellElement(c) || 'support';
  const support = JOB_ROLES[c.job] === 'support' ? `<div class="inventory-row"><div><strong>${JOBS[c.job].skill}</strong><p>Restore party HP</p></div><button data-attune="support" ${current === 'support' || !canEditFieldLoadout(c) ? 'disabled' : ''}>${current === 'support' ? 'Prepared' : 'Prepare'}</button></div>` : '';
  const rows = support + Object.entries(ELEMENTS).filter(([,e]) => e[combatJob(c.job)]).map(([id, e]) => `<div class="inventory-row"><div><strong>${e[combatJob(c.job)]}</strong><p>${e.name} magic · strong against ${ELEMENTS[e.beats]?.name || 'Undead'}</p></div><button data-attune="${id}" ${current === id || !canEditFieldLoadout(c) ? 'disabled' : ''}>${current === id ? 'Prepared' : 'Prepare'}</button></div>`).join('');
  showCharacterModal('skills', c, c.name + '’s spellbook', `<p>Prepare one spell for manual casts and automatic farming. Weakness adds 50% spell damage. Matching the enemy element reduces it by 25%.</p>${rows}${modalError}`,'ELEMENTAL MAGIC');
}
function buildBook() {
  const c = selectedCharacters()[0];
  if (!c || selected.size !== 1) return toast('Select one adventurer to configure a build.');
  const current = selectedBuild(c.job, c.buildId);
  const rows = classBuilds(c.job).map(build => `<section class="build-option ${current?.id === build.id ? 'active' : ''}"><div><span class="eyebrow">${build.style.toUpperCase()} · ${build.rotation}</span><h3>${build.name}</h3><p>Signature: ${build.skills.at(-1)} · ${build.resource}</p><p>${build.skills.join(' · ')}</p></div><button data-build="${build.id}" ${(current?.id === build.id&&!c.skillTrainingPreset) || !canEditFieldLoadout(c) ? 'disabled' : ''}>${current?.id === build.id ? (c.skillTrainingPreset?'Train this build':'Active build') : 'Prepare build'}</button></section>`).join('');
  showCharacterModal('skills', c, c.name + '’s combat build', `<p>Builds set the automatic skill rotation and combat behavior. Your chosen build is saved with this adventurer.</p>${rows || '<p>This class has no combat build options yet.</p>'}${modalError}`, 'CLASS TRAINING');
}
const ELEMENT_NAMES = {
  neutral: 'Neutral', water: 'Water', earth: 'Earth', fire: 'Fire', wind: 'Wind',
  poison: 'Poison', holy: 'Holy', shadow: 'Shadow', ghost: 'Ghost', undead: 'Undead',
};

function renderFieldGuideCards() {
  ensureRecords(state);
  const habitats = Object.fromEntries(PLACED_MONSTERS.map(id => [id, Object.values(MAPS).find(map =>
    map.monster === id || map.alternateMonster === id || map.miniBoss === id || map.species?.includes(id) || map.retinue?.includes(id) || map.zones?.some(zone => zone.kind === id))?.id || 'meadow']));
  const fieldBosses=Object.fromEntries(Object.values(FIELD_MVP_ENCOUNTERS).map(e=>[e.kind,e.mapId]));
  Object.assign(habitats,fieldBosses);
  const query = guideSearchQuery.trim().toLowerCase();
  const results = Object.entries(habitats).filter(([id, mapId]) => {
    const mob = MONSTERS[id], element = AFFINITIES[id] || 'neutral';
    if (guideElementFilter !== 'all' && element !== guideElementFilter) return false;
    if (query) {
      const hay = `${mob.name} ${MAPS[mapId].name} ${mob.material || ''} ${CARDS[cardForMonster(id)]?.name || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
  const cards = results.map(([id, mapId]) => {
    const mob = MONSTERS[id], element = AFFINITIES[id] || 'neutral', weak = Object.values(ELEMENTS).find(e => e.beats === element);
    const elemLabel = ELEMENTS[element]?.name || ELEMENT_NAMES[element] || 'Neutral';
    const isFieldMvp=Object.hasOwn(fieldBosses,id);
    const isMvp = isFieldMvp || (MAPS[mapId].boss && MAPS[mapId].monster === id);
    const map = MAPS[mapId];
    const entry = {kind:id,mapId,isFieldMvp,isMiniBoss:map.miniBoss===id && !map.species?.includes(id)};
    const matIcon = mob.material ? supplyIconPath(mob.material) : null;
    const dropId=cardForMonster(id), card=CARDS[dropId];
    const dropCard=PLACED_CARDS.includes(dropId)||(card?.staged===true&&tracksStagedFieldCards())?card:null;
    const dropOdds = dropCard ? fieldCardDropOdds({cardId:dropId,isMvp,isMiniBoss:entry.isMiniBoss,
      hasElite:state.maps[mapId]?.monsters.some(enemy=>enemy.kind===id && enemy.isElite)}) : '';
    const seen = state.collection?.monsters?.[id] || 0;
    const route = atlasMonsterRoute(id);
    return `<section class="bounty-entry guide-card ${isMvp ? 'is-mvp' : ''}">
      <div class="guide-card-top">
        <div class="guide-sprite-box">
          ${isMvp ? '<span class="guide-mvp-tag">MVP</span>' : ''}
          <img alt="" src="${sprites.monsterPortrait(id)}" loading="lazy">
        </div>
        <div class="guide-title-block">
          <span class="eyebrow">${esc(MAPS[mapId].name)}</span>
          <h3>${esc(mob.name)}</h3>
          <div class="guide-chips">
            <span class="guide-chip">${esc(elemLabel)}</span>
            <span class="guide-chip ${weak ? 'is-weak' : ''}">${weak ? 'Weak to ' + esc(weak.name) : 'Standard spell damage'}</span>
          </div>
        </div>
      </div>
      <div class="guide-stats-strip">
        <div><small>HP</small><strong>${number(monsterMaxHp(entry))}</strong></div>
        <div><small>ATK / DEF</small><strong>${monsterAtk(entry)} / ${mob.def || 0}</strong></div>
        <div><small>EXP / Job</small><strong>${number(mob.exp)} / ${number(mob.jobExp)}</strong></div>
      </div>
      <div class="guide-drops">
        <div class="guide-drop-line">${matIcon ? `<img src="${esc(matIcon)}" alt="">` : ''}<span>Material · <strong>${esc(mob.material)}</strong></span></div>
        ${dropCard ? `<div class="guide-drop-line"><img src="${esc(dropCard.icon)}" alt=""><span>${esc(dropCard.name)} · ${esc(dropOdds)} (${esc(dropCard.description)})</span></div>` : ''}
      </div>
      ${route ? `<div class="guide-drop-line" data-guide-route="${esc(route.mapId)}"><span>${esc(route.caption)}</span><button type="button" data-guide-map="${esc(route.mapId)}">View Bamboo Grove ↗</button></div>` : ''}
      <div class="guide-footer">
        <span class="guide-kill-stamp">${seen ? `${number(seen)} defeated` : 'Unrecorded'}</span>
        <button data-guide-map="${mapId}">View field ↗</button>
      </div>
    </section>`;
  }).join('');
  return { cards: cards || '<p class="muted">No field monsters match these filters.</p>', count: results.length };
}

function updateFieldGuideResults() {
  const {cards, count} = renderFieldGuideCards();
  html('guide-grid', cards);
  const summary = `${count} ${count === 1 ? 'monster' : 'monsters'}`;
  if ($('guide-results-count').textContent !== summary) $('guide-results-count').textContent = summary;
}

function playerHelp({progression=false} = {}) {
  showModal('Start Here', playerHelpMarkup({progression})+'<p><button data-hud-rules>Stacking &amp; stat caps reference</button></p>', 'ADVENTURER HANDBOOK', {hub:'help'});
  if(progression)modal.querySelector('[data-help-progression] > summary')?.focus();
}
function fieldGuide() {
  guideElementFilter = 'all';
  guideSearchQuery = '';
  const presentElements = new Set(PLACED_MONSTERS.map(id => AFFINITIES[id] || 'neutral'));
  const elemOptions = [['all', 'All elements'], ...Object.entries(ELEMENT_NAMES).filter(([id]) => presentElements.has(id))];
  const toolbar = `<div class="settings-actions"><button type="button" data-open-progression-guide>Gear progression &amp; farming routes</button></div>
  <section class="journal-guide-filters" aria-label="Field guide filters">
    <label for="guide-search">Search <input type="search" id="guide-search" placeholder="Monster, map, or drop" autocomplete="off"></label>
    <label for="guide-element">Element <select id="guide-element">
      ${elemOptions.map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}
    </select></label>
    <span id="guide-results-count" role="status"></span>
  </section>`;
  showModal('Monster field guide', `${toolbar}<div id="guide-grid" class="guide-grid"></div>`, 'BESTIARY ARCHIVES', { hub: 'guide' });
  $('guide-search').oninput = event => {
    guideSearchQuery = event.target.value;
    updateFieldGuideResults();
  };
  $('guide-element').onchange = event => {
    guideElementFilter = event.target.value;
    updateFieldGuideResults();
  };
  updateFieldGuideResults();
}

// The guild board: up to three contracts at once. Kills from any team count while they are held.
function bountyBoard({ refresh = false } = {}) {
  const held = new Map((state.bounties || []).map(c => [c.id, c]));
  const full = held.size >= MAX_CONTRACTS;
  const pips = Array.from({ length: MAX_CONTRACTS }, (_, idx) => {
    const entry = (state.bounties || [])[idx];
    if (!entry) return '<i></i>';
    const done = entry.kills >= bountyGoal(entry);
    return `<i class="${done ? 'is-ready' : 'is-filled'}"></i>`;
  }).join('');
  const slotPill = `<span class="bounty-slot-pips" aria-hidden="true">${pips}</span><span>Active Contracts · ${held.size} / ${MAX_CONTRACTS}</span>`;

  const rank=id=>{const entry=held.get(id);return !entry?2:entry.kills>=bountyGoal(entry)?0:1;};
  const entries=Object.entries(BOUNTIES);
  entries.sort(([a],[b])=>rank(a)-rank(b));
  const rows = entries.map(([id, bounty]) => {
    const contract = held.get(id);
    const goal = contract ? bountyGoal(contract) : bounty.count;
    const claimable = contract && contract.kills >= goal;
    const statusBadge = claimable
      ? '<span class="bounty-status-badge is-ready">Ready to claim</span>'
      : contract
        ? '<span class="bounty-status-badge is-active">Active hunt</span>'
        : '<span class="bounty-status-badge">Open contract</span>';
    const controls = contract
      ? `<button class="${claimable ? 'primary' : ''}" data-bounty="claim" data-id="${id}" ${claimable ? '' : 'disabled'}>Claim reward</button><button data-bounty="abandon" data-id="${id}">Abandon</button>`
      : `<button data-bounty="accept" data-id="${id}" ${full ? 'disabled' : ''}>Accept hunt</button>`;
    return `<article class="redesign-bounty">
      <div class="bounty-pedestal"><img class="bounty-mob-sprite" src="${sprites.monsterPortrait(bounty.target)}" alt=""></div>
      <div><h3>${esc(bounty.name)}</h3><p>${esc(MAPS[bounty.map].name)} · ${esc(MONSTERS[bounty.target].name)}</p></div>
      <div>${statusBadge}<small>${contract?number(contract.kills):0} / ${number(goal)} defeated</small></div>
      <div><strong>${number(contract?bountyZeny(contract):bounty.zeny)} Zeny</strong></div>
      <div class="detail-actions">${controls}</div></article>`;
  }).join('');
  if (refresh) {
    html('bounty-board', rows);
    html('bounty-slots-summary', slotPill);
    const readyLedger=modal.querySelector('.camp-station--bounties [data-camp-count="claimable"]');
    if (readyLedger) readyLedger.textContent=number((state.bounties||[]).filter(entry=>entry.kills >= bountyGoal(entry)).length);
    return;
  }
  const readyCount=(state.bounties||[]).filter(entry=>entry.kills >= bountyGoal(entry)).length;
  const body=`<section class="camp-panel camp-contracts">${campDeskHeading('01','Posted Hunts','Kills of the listed monster on the listed map count from any deployed team, even offline.')}
    <div id="bounty-slots-summary" class="bounty-slots-pill">${slotPill}</div><div id="bounty-board" class="bounty-grid">${rows}</div></section>${modalError}`;
  showModal('Bounty board',campJournal('bounties','Contract Board',
    'Accept a posted hunt, follow its progress, and claim the listed reward when the contract is complete.',
    relicPreviewIcon('training'),[['Active contracts',`${held.size} / ${MAX_CONTRACTS}`],['Ready to claim',number(readyCount),'claimable'],['Posted hunts',number(Object.keys(BOUNTIES).length)]],body),
    'CAMP STATION · HUNTING CONTRACTS', {hub:'bounties'});
}

let forgeSection='refine',insigniaSelected='',insigniaSearch='';
const openCampWorkbench=kind=>{forgeSection=kind;bagStation='refining';bag();};
function insigniaRecords(){
 return Object.entries(FORGE).map(([id,recipe])=>{
   const item=EQUIPMENT[id],price=forgePrice(state,id);
   const ingredients=Object.entries(recipe.materials).map(([name,qty])=>({name,qty,have:state.inventory.materials[name]||0,icon:supplyIconPath(name),
     sources:Object.values(MAPS).filter(map=>!map.boss&&(map.species||[]).some(kind=>MONSTERS[kind]?.material===name)).map(map=>map.name)}));
   const met=ingredients.filter(i=>i.have>=i.qty).length;
   return {id,name:item.name,description:item.description,icon:relicPreviewIcon(id),price,ingredients,met,
     owned:state.inventory.equipment[id]||0,ready:met===ingredients.length&&price<=state.inventory.zeny};
 }).sort((a,b)=>Number(b.ready)-Number(a.ready));
}
function showInsignias(){
 const recipes=insigniaRecords(), selected=recipes.find(r=>r.id===insigniaSelected)||recipes[0];
 insigniaSelected=selected?.id||'';
 showModal('Insignias', workstation({
   name:'Insignia',owner:`<p>Craft insignias with materials gathered in the field.</p><strong>${number(state.inventory.zeny)} Zeny</strong>`,
   picker:insigniaLibrary(recipes,selected,insigniaSearch),detail:insigniaDetail(selected)
 })+modalError,'CAMP',{hub:'storage'});
 const board=$('modal-body'),search=$('recipe-search');
 const update=()=>{
   insigniaSearch=search.value;
   const visible=recipes.filter(row=>row.name.toLowerCase().includes(insigniaSearch.trim().toLowerCase()));
   const ids=new Set(visible.map(r=>r.id));
   if(!ids.has(insigniaSelected))insigniaSelected=visible[0]?.id||'';
   for(const row of board.querySelectorAll('[data-insignia-pick]')){
     row.hidden=!ids.has(row.dataset.insigniaPick);
     row.setAttribute('aria-pressed',String(row.dataset.insigniaPick===insigniaSelected));
   }
   $('recipe-empty').hidden=!!visible.length;
   const pane=board.querySelector('.craft-detail');
   pane.innerHTML=insigniaDetail(visible.find(r=>r.id===insigniaSelected));
 };
 search.oninput=update;
 board.querySelector('.insignia-list').onclick=e=>{
   const button=e.target.closest('[data-insignia-pick]');
   if(button){insigniaSelected=button.dataset.insigniaPick;update();}
 };
 update();
}
function storage(destination='forge') {
  // Token exchange board. Each field prices its own tokens from its band, so a
  // meadow token and an Abyss Lake token are no longer interchangeable, and the
  // row explains what is still needed instead of showing disabled buttons.
  // Fields whose miniboss was retired (forest-ridge) still appear, because their
  // tokens now come from the MVP encounter on that field.
  const tokenFields = Object.keys(MAPS).filter(id => MAPS[id].miniBoss || FIELD_MVP_BY_MAP[id] || (state.inventory.minibossTokens?.[id] || 0) > 0);
  const tokenRow = id => {
    const board = tokenExchangeBoard(id, state.inventory.minibossTokens?.[id] || 0);
    const mvpOnly = !MAPS[id].miniBoss && FIELD_MVP_BY_MAP[id];
    const source = !board.items.length
      ? 'No exchange is available for this field. Your tokens are kept.'
      : mvpOnly
      ? `${esc(FIELD_MVP_ENCOUNTERS[FIELD_MVP_BY_MAP[id]].name)} pays ${MVP_TOKEN_BATCH} tokens per rewarded clear.`
      : `One token per miniboss kill. ${board.missing ? `${board.missing} more for the cheapest reward.` : 'You can afford an exchange.'}`;
    return `<div class="inventory-row" data-token-field="${esc(id)}">
      <div><strong>${esc(MAPS[id].name)} tokens · ${number(board.held)}</strong>
      <p>${esc(board.label)} · ${source}</p></div>
      <div>${board.items.map(option => `<button data-miniboss-exchange="${esc(id)}" data-item="${esc(option.key)}" ${board.affordable.includes(option.key) ? '' : 'disabled'}>${esc(EQUIPMENT[option.key].name)} · ${number(option.price)}</button>`).join(' ')}</div>
    </div>`;
  };
  // Show fields the player holds tokens for first, then a short list of fields
  // they have never cleared, so the board stays a map of the economy rather than
  // a wall of 34 empty rows.
  const heldFields = tokenFields.filter(id => (state.inventory.minibossTokens?.[id] || 0) > 0);
  const tokenRows = heldFields.length
    ? heldFields.map(tokenRow).join('')
    : '<p class="tiny muted">Defeat field minibosses to earn tokens for that field.</p>';
  const untouched = tokenFields.filter(id => !heldFields.includes(id)).length;
  const untouchedNote = untouched
    ? `<p class="tiny muted">${number(untouched)} other fields also issue tokens; their bands and prices scale with the field's recommended level.</p>`
    : '';

  // Field MVP reward ledger. Ten entries always shown, because an encounter the
  // owner has never met is a real fact about the save and hiding it would make
  // the remaining roadmap work invisible. An entry is only "claimable" when the
  // owner's rewarded-clear window has actually expired.
  const mvpRows = FIELD_MVP_IDS.map(id => {
    const enc = FIELD_MVP_ENCOUNTERS[id];
    const record = state.mvpRewards?.bosses?.[id];
    const clears = record?.rewardedKills || 0;
    const remaining = record ? fieldMvpRewardCooldownRemaining(Math.floor(state.time), record.rewardedAt) : 0;
    const ready = clears === 0 || remaining === 0;
    const status = !record || clears === 0 ? 'Not yet cleared'
      : ready ? 'Reward available' : `Reward in ${Math.ceil(remaining / 60)} min`;
    return `<div class="inventory-row" data-mvp-row="${esc(id)}">
      <div><strong>${esc(enc.name)}${record?.firstClearDone ? ' · first clear' : ''}</strong>
      <p>${esc(MAPS[enc.mapId].name)} · ${number(clears)} rewarded clear${clears === 1 ? '' : 's'} · ${number(record?.attempts || 0)} attempt${(record?.attempts || 0) === 1 ? '' : 's'}</p></div>
      <span class="tiny ${ready ? '' : 'muted'}" data-mvp-status="${esc(id)}">${enc.artReady ? esc(status) : 'Awaiting authentic art'}</span>
    </div>`;
  }).join('');

  const materialsMarkup = Object.entries(state.inventory.materials).length
    ? `<div class="vault-material-grid">${Object.entries(state.inventory.materials).map(([name, count]) => {
        const icon = supplyIconPath(name);
        const sources=Object.values(MAPS).filter(map=>!map.boss&&(map.species||[]).some(kind=>MONSTERS[kind]?.material===name)).map(map=>map.name);
        const origin=sources.length ? `Found in: ${sources.slice(0,3).join(', ')}${sources.length>3 ? ` and ${sources.length-3} more fields` : ''}.` : 'Obtained from field enemies or rewards.';
        return `<div class="vault-mat-tile">${itemPreview(name,icon,`${number(count)} stored`,[ORE_INFO[name]?.description || 'Field crafting material.',origin])}</div>`;
      }).join('')}</div>`
    : '<p class="muted">No field materials gathered yet — deploy your adventurers to start collecting drops.</p>';

  const relicsMarkup = `<div class="vault-relic-grid">${Object.entries(state.inventory.equipment).map(([id, count]) =>
    `<article class="vault-relic-card">${itemPreview(EQUIPMENT[id].name,relicPreviewIcon(id),`${number(count)} stored`,[EQUIPMENT[id].description,id === 'training' ? 'Starter weapon.' : `Refines with ${EQUIPMENT[id].refineMaterial || 'materials listed at camp'}.`])}</article>`
  ).join('')}</div>`;

  if(destination==='materials'){
    showModal('Materials & relics',`<div class="redesign-pair"><section class="camp-panel"><h3>Field materials</h3>${materialsMarkup}</section><section class="camp-panel"><h3>Insignias &amp; relics</h3>${relicsMarkup}</section></div>`,'BAG · SHARED INVENTORY',{hub:'materials'});
    return;
  }
  if(destination==='rewards'){
    showModal('MVP rewards',`<section class="camp-panel"><h3>Rewarded clears</h3><p class="tiny muted">A reward becoming available is not a claim. Defeat the boss again to earn it.</p><div class="redesign-ledger">${mvpRows}</div></section>
      <section class="camp-panel"><h3>Field tokens</h3>${tokenRows}${untouchedNote}</section>${modalError}`,'QUESTS · MVP REWARDS',{hub:'rewards'});
    return;
  }
  showInsignias();
}
function preferredSlotForCharacter(c, item) {
  if (!item) return 'weapon';
  if (!item.slot.startsWith('accessory')) return item.slot;
  const other = item.slot === 'accessory1' ? 'accessory2' : 'accessory1';
  const pair = gearSetsFor(gearSetPieceId(item)).find(set => set.accessoryPair);
  if (pair) {
    const partner = pair.items.find(id => id !== item.setPieceId);
    if (c?.gear?.[item.slot]?.itemId === partner) return other;
  }
  if (!c?.gear?.[item.slot]) return item.slot;
  if (!c?.gear?.[other]) return other;
  return item.slot;
}
function bagActiveCharacter() {
  const units=selectedCharacters();
  return units.length===1 ? units[0] : state.characters[0];
}
function bagInspectedItem(c, uid) {
  const owners=bagStation==='equipment' ? state.characters : [c];
  return (state.inventory.gearItems||[]).find(item=>item.uid===uid) || owners.flatMap(owner=>Object.values(owner?.gear||{})).find(item=>item?.uid===uid);
}
const canPairDagger = (c,item) => hasDaggerOffhandSlot(c?.job)&&isDaggerGear(item)&&isDaggerGear(gearItemFor(c.gear?.weapon))&&!c.gear?.shield;
function gearPreviewForSlot(c,instance,slot) {
  const gear={...c.gear,[slot]:instance};
  if(slot==='shield'||(slot==='weapon'&&!isDaggerGear(gearItemFor(instance))))delete gear[OFFHAND_DAGGER_SLOT];
  if(slot==='weapon'&&gearUsesBothHands(gearItemFor(instance)))delete gear.shield;
  return {...c,gear};
}
function bagEquipEligibility(c, instance) {
  if (!c) return 'Choose an adventurer.';
  if (c.status==='down') return 'Needs to recover.';
  const item=GEAR_ITEMS[instance.itemId];
  if (!item) return 'This item cannot be equipped.';
  const restriction=gearJobRestriction(c.job,item);
  if (restriction) return restriction;
  if (c.level < (item.equipLevel||0)) return `Requires Base Lv. ${item.equipLevel}.`;
  if (!canEquipGear(c.job,instance.itemId,c.level)) return 'Job cannot equip this item.';
  return item.slot==='shield'?shieldEquipBlock(c):'';
}
function bagItemPreview(c, uid) {
  const instance=bagInspectedItem(c,uid);
  if(!instance) return stationPreview('Item details',null,['Select an item to check its stats, sockets and refinement.']);
  const owners=bagStation==='equipment' ? state.characters : [c];
  const owner=owners.find(unit=>Object.values(unit?.gear||{}).some(item=>item?.uid===uid));
  const item=GEAR_ITEMS[instance.itemId];
  const details=stationPreview(gearInstanceTitle(instance),gearIconPath(item),equipmentPreviewNotes(instance,owner ? `Equipped by ${owner.name}.` : 'In the Personal Bag.'),gearSetLines(item));
  if(owner||!item||bagStation!=='equipment')return details;
  const recipient=state.characters.find(unit=>unit.id===bagRecipientId);
  const noBowRecipient=item.kind==='Bow'&&!state.characters.some(unit=>!bagEquipEligibility(unit,instance));
  const blocked=noBowRecipient?'No eligible adventurer can equip this bow.':bagEquipEligibility(recipient,instance);
  const choices=state.characters.map(unit=>{
    const reason=bagEquipEligibility(unit,instance);
    return `<option value="${esc(unit.id)}" ${recipient===unit?'selected':''} ${gearJobRestriction(unit.job,item)?'disabled':''}>${esc(unit.name)} · ${esc(JOBS[unit.job].name)} Lv.${unit.level}${reason?` · ${esc(reason)}`:''}</option>`;
  }).join('');
  const slot=recipient ? preferredSlotForCharacter(recipient,item) : '';
  const dual=!blocked&&canPairDagger(recipient,item);
  const before=blocked?null:stats(recipient);
  const preview=target=>{
    const projected=gearPreviewForSlot(recipient,instance,target);
    const replaced=recipient.gear?.[target];
    const returned=recipient.gear?.[OFFHAND_DAGGER_SLOT]&&!projected.gear[OFFHAND_DAGGER_SLOT];
    const status=`${dual&&target==='weapon'?'Main hand':gearSlotLabel(target)} · ${replaced?`Replaces ${gearInstanceTitle(replaced)}; current gear returns to the bag.`:'Empty slot.'}${returned?' The off-hand dagger also returns to the bag.':''}${target==='weapon'&&recipient.gear?.shield&&!projected.gear.shield?' The shield returns to the Personal Bag.':''}`;
    const id=target===slot?' id="bag-equip-status"':'';
    return `<div class="bag-gear-preview" data-bag-gear-preview="${esc(target)}"><p${id} class="tiny muted" role="status">${esc(status)}</p><div class="gear-delta">${gearStatDeltaMarkup(before,stats(projected))}</div></div>`;
  };
  return details+`<div class="bag-equip-detail"><label for="bag-recipient">Equip on</label><select id="bag-recipient" data-bag-recipient aria-describedby="bag-equip-status"><option value="">Choose an adventurer</option>${choices}</select>${dual?'<div class="bag-equip-actions">':''}<button type="button" data-bag-equip-uid="${esc(instance.uid)}" ${blocked?'disabled':''}>${dual?'Equip main hand':'Equip'}</button>${dual?`<button type="button" data-bag-equip-uid="${esc(instance.uid)}" data-bag-equip-slot="${OFFHAND_DAGGER_SLOT}">Equip off hand</button></div>`:''}${blocked?`<p id="bag-equip-status" class="tiny muted" role="status">${esc(blocked)}</p>`:preview(slot)+(dual?preview(OFFHAND_DAGGER_SLOT):'')}</div>`;
}
let forgePickerPage=0,forgeQuery='',bagOrder='slot';
function gearRowCopy(instance){
  const copy=String(instance.uid||'').match(/\d+$/)?.[0];
  return copy?` · Copy #${copy}`:'';
}
function gearInstanceRow(instance,context,mode='bag') {
  const item=GEAR_ITEMS[instance.itemId];
  if(!item)return '';
  const icon=gearIconPath(item);
  const cards=(instance.cards||[]).map((id,index)=>cardSocketLabel(id,instance.cardStars?.[index] || 0));
  const sockets=item.slots?`Sockets ${cards.length}/${item.slots}${cards.length?` · ${cards.join(', ')}`:''}`:'No sockets';
  const affixes=gearAffixText(instance);
  if(mode==='forge')return `<button type="button" class="insignia-choice" data-forge-pick="${esc(instance.uid)}" aria-pressed="${instance.uid===bagInspectUid}">${icon?`<img src="${esc(icon)}" alt="" width="32" height="32">`:''}<span><strong>${esc(item.name)}${instance.refine?` +${instance.refine}`:''}</strong><small>${esc(context+gearRowCopy(instance))}</small></span><span>${instance.enchant?.pending?'Roll ready':instance.enchant?.applied?'Enchanted':''}</span></button>`;
  const marker=mode==='forge'?'data-forge-pick':'data-bag-inspect';
  return `<button class="station-item-select gear-instance-row" type="button" ${marker}="${esc(instance.uid)}" aria-pressed="${instance.uid===bagInspectUid}">
    ${icon?`<img src="${esc(icon)}" alt="" width="30" height="30" loading="lazy">`:''}
    <span class="gear-instance-content"><span class="gear-instance-heading"><strong>${esc(item.name)}</strong><span class="gear-instance-rank">${item.refineable?`+${instance.refine||0}`:'Not refinable'}</span></span>
      <small>${esc(context+gearRowCopy(instance))}</small><span class="gear-instance-affixes">${esc(affixes||'No random bonuses')}</span><span class="gear-instance-sockets">${esc(sockets)}</span></span></button>`;
}
function availableForgeItems(c){
  const worn=Object.values(c?.gear||{});
  const available=[...worn,...(state.inventory.gearItems||[])].filter(it=>it&&Object.hasOwn(GEAR_ITEMS,it.itemId));
  return [...new Map(available.map(it=>[it.uid,it])).values()];
}
function forgePickerResults(c,choices=availableForgeItems(c)){
  if(forgeSection==='enchant')choices=choices.filter(it=>normalEnchantOptions(GEAR_ITEMS[it.itemId]).length);
  const worn=new Set(Object.values(c?.gear||{}).map(it=>it?.uid));
  const terms=forgeQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches=choices.filter(it=>{
    const item=GEAR_ITEMS[it.itemId];
    const cards=(it.cards||[]).map(id=>CARDS[id]?.name||id).join(' ');
    const text=`${item.name} ${item.kind} ${traitText(item,SKILLS)} ${GEAR_SLOTS[item.slot]||''} +${it.refine||0} ${gearAffixText(it)} ${cards} ${gearRowCopy(it)}`.toLowerCase();
    return terms.every(term=>text.includes(term));
  });
  const paged=stationPage(matches,forgePickerPage,'forge');
  forgePickerPage=paged.page;
  const rows=paged.rows.map(it=>gearInstanceRow(it,`${GEAR_SLOTS[GEAR_ITEMS[it.itemId].slot]} · ${worn.has(it.uid)?`Equipped by ${c.name}`:'In Personal Bag'}`,'forge')).join('');
  return `<div class="gear-instance-list">${rows||'<p class="tiny muted">No equipment matches.</p>'}</div>${matches.length>stationPageSize?paged.controls:''}`;
}
function forgePicker(c,choices) {
  return `<section class="gear-forge-picker" aria-labelledby="forge-picker-label"><h4 id="forge-picker-label">Equipment to inspect</h4>
    <label class="forge-picker-search">Find gear<input type="search" id="forge-picker-query" placeholder="Name, skill, bonus, rank or card" value="${esc(forgeQuery)}"></label>
    <div id="forge-picker-results">${forgePickerResults(c,choices)}</div></section>`;
}
function dedicatedEnchant(c,instance){
 const base=instance&&GEAR_ITEMS[instance.itemId];
 const demo=currentSession?.mode==='test'&&currentSession.profileId==='interface-workshop-demo'&&instance?.itemId==='knife';
 const example=demo?{...instance,enchant:{version:1,sequence:2,misses:1,
   applied:{normal:[{id:'force',value:3},{id:'focus',value:2},{id:'reserve',value:4}],special:{id:'razor_focus',rank:2}},
   pending:{sequence:2,guaranteed:false,result:{normal:[{id:'str',value:4},{id:'agi',value:3},{id:'luk',value:4}],special:null}}}}:instance;
 const preview=forgeEnchantPreview(c,base,example,{legacyPool:!mixedEnchantRolls&&!demo});
 const dust=state.inventory.materials?.[ENCHANT_MATERIAL]??0;
 const readyHere=c&&!c.mapId&&c.status!=='down', cloud=gearEnchantV1&&cloudReady()&&!soloActive;
 const button=(action,label,enabled,primary=false)=>`<button type="button" ${primary?'class="primary"':''} data-forge-enchant-action="${action}" data-uid="${esc(instance?.uid??'')}" ${enabled?'':'disabled'}>${label}</button>`;
 const eligible=!!preview&&!preview.legacy&&cloud&&readyHere;
 const action=preview?.proposed?button('keep','Keep current roll',eligible)+button('accept','Apply new roll',eligible,true):button('roll','Roll enchant',eligible&&gearEnchantCost>0&&dust>=gearEnchantCost,true);
 const kills=fieldEnchantDust?pendingFieldEnchantKills(state):0;
 const claim=fieldEnchantDust?`<section class="craft-dust"><span><strong>Field Dust</strong> · ${number(kills)} defeats to check</span>${button('claim-field','Collect field Dust',cloud&&kills>0)}</section>`:'';
 const status=demo?'Example comparison. This preview does not change the item or spend Dust.':!gearEnchantV1?'Enchanting needs a compatible signed-in save.':preview?.legacy?'This copy has legacy bonuses. They cannot be rerolled.':!readyHere?'Choose a recovered adventurer at camp.':!cloud?'Confirm your cloud save before enchanting.':preview?.proposed?'Refine, card sockets and set effects stay unchanged.':!gearEnchantCost?'New rolls are paused.':dust<gearEnchantCost?'Not enough Enchanting Dust.':'Roll a result, then choose which enchant to keep. Paid rolls are not refunded.';
 const model=preview?{...preview,sets:preview.sets.map(entry=>({...entry,detail:setBonusText(entry.set),pieces:entry.set.items.map(gearSetPieceName).join(' + ')}))}:null;
 return enchantWorkbench({item:base?{name:gearInstanceTitle(instance),icon:gearIconPath(base),slot:GEAR_SLOTS[base.slot]||base.kind,context:demo?'Preview example':[base.equipLevel?`Base Lv. ${base.equipLevel}`:'Equipment',traitText(base,SKILLS)].filter(Boolean).join(' · ')}:null,preview:model,dust,cost:gearEnchantCost,action,claim,status,
   statLabel:key=>SET_STAT_LABELS[key]||({healingReceivedPct:'Healing received',rangedDamagePct:'Ranged damage',meleePhysicalDamagePct:'Melee damage'}[key]??key)});
}
function forgePanel(c, canWork, choices) {
  const selected=choices.find(item=>item.uid===bagInspectUid);
  const base=selected&&GEAR_ITEMS[selected.itemId];
  const cost=base?.refineable&&refineCost(base,selected.refine);
  const ores=cost&&(state.inventory.items[cost.material]||0);
  const available=cost&&ores>=cost.amount&&state.inventory.zeny>=cost.zeny;
  const targetRank=selected&&selected.refine+1;
  const chance=base&&refineSuccessPercent(base,selected.refine);
  const outcome=forgeResult?.outcome||'';
  const icon=(base&&gearIconPath(base))||forgeResult?.icon;
  const lock=performance.now()<forgeLockUntil;
  const hint=!canWork?'Refine with a recovered adventurer at camp.':!available?'Not enough Zeny or ore.':targetRank<=refineSafeLimit(base)?'Safe refinement.':refineFailureHint(selected.refine);
  return `<section class="camp-forge" aria-labelledby="camp-forge-title">
    <h4 id="camp-forge-title">Forge bench</h4>
    <div class="camp-forge-stage" data-forge-outcome="${outcome}" aria-hidden="true">
      <img class="camp-forge-anvil" src="/assets/forge-native/anvil.png" alt="">
      <span class="camp-forge-hammer"><img src="/assets/forge-native/hammer.png" alt=""></span>
      <img class="camp-forge-ring" src="/assets/forge-native/ring.png" alt="">
      <img class="camp-forge-spark" src="/assets/forge-native/spark.png" alt=""><img class="camp-forge-spark camp-forge-spark--second" src="/assets/forge-native/spark.png" alt="">
      ${icon?`<img class="camp-forge-item" src="${esc(icon)}" width="34" height="34" alt="">`:''}
      ${outcome?`<img class="camp-forge-banner" src="/assets/forge-native/${outcome==='success'?'success':'failed'}.png" alt="">`:''}
      ${outcome==='broken'?'<img class="camp-forge-broken-back" src="/assets/forge-native/broken_back.png" alt=""><img class="camp-forge-broken-front" src="/assets/forge-native/broken_front.png" alt="">':''}
    </div>
    <div class="camp-forge-controls"><strong class="camp-forge-item-name">${base?esc(gearInstanceTitle(selected)):'No equipment selected'}</strong>
      ${cost?`<dl class="camp-forge-facts"><div><dt>Refinement</dt><dd>+${selected.refine} → +${targetRank}</dd></div><div><dt>Success chance</dt><dd>${chance}%</dd></div><div><dt>Cost</dt><dd>${number(cost.zeny)}z</dd></div><div><dt>${esc(ITEMS[cost.material].name)}</dt><dd>${cost.amount} needed · ${number(ores)} owned</dd></div>${base.kind==='Katar'?`<div><dt>Katar physical ATK bonus</dt><dd>${katarPowerText(base,selected.refine)} → ${katarPowerText(base,targetRank)}</dd></div>`:''}</dl>
        <small>${hint}</small><button type="button" class="primary" data-refine-at-forge="${esc(selected.uid)}" ${canWork&&available&&!lock?'':'disabled'}>Refine to +${targetRank}</button>`
        :base?(base.refineable&&selected.refine>=20?'<small>Maximum refinement (+20).</small>':'<small>This item cannot be refined.</small>'):'<small>Select a stored or equipped item to see its cost and odds.</small>'}
      <p class="camp-forge-result" data-forge-result="${outcome}" role="status">${esc(forgeResult?.message||'')}</p>
    </div></section>`;
}
function bag() {
  const selectedUnits = selectedCharacters();
  const activeChar = bagActiveCharacter();
  const atCamp = activeChar && !activeChar.mapId && activeChar.status !== 'down';
  const charPicker = `<div class="bag-char-bar"><span class="eyebrow">${bagStation==='travel'?'ASSIGN SUPPLIES TO':'INSPECT &amp; EQUIP FOR'}</span><div class="bag-char-pills">${state.characters.map(unit => `<button type="button" class="bag-char-pill ${activeChar?.id === unit.id ? 'is-active' : ''}" data-bag-char="${unit.id}"><img src="${sprites.portrait(unit)}" alt="" width="22" height="22"><span>${esc(unit.name)} <small>${esc(JOBS[unit.job].name)} Lv.${unit.level}</small></span></button>`).join('')}</div></div>`;

  const allInstances = state.inventory.gearItems || [];
  const slotFilters = [
    ['all', 'All', allInstances.length],
    ['weapon', 'Weapons', allInstances.filter(i => GEAR_ITEMS[i.itemId]?.slot === 'weapon').length],
    ['armor', 'Armor', allInstances.filter(i => GEAR_ITEMS[i.itemId]?.slot === 'armor').length],
    ['shield', 'Shields', allInstances.filter(i => GEAR_ITEMS[i.itemId]?.slot === 'shield').length],
    ['head', 'Headgear', allInstances.filter(i => GEAR_ITEMS[i.itemId]?.slot === 'head').length],
    ['garment', 'Garments', allInstances.filter(i => GEAR_ITEMS[i.itemId]?.slot === 'garment').length],
    ['footwear', 'Footwear', allInstances.filter(i => GEAR_ITEMS[i.itemId]?.slot === 'footwear').length],
    ['accessory1', 'Accessories', allInstances.filter(i => GEAR_ITEMS[i.itemId]?.slot?.startsWith('accessory')).length],
  ];
  const filteredInstances = allInstances.filter(instance => {
    const slot = GEAR_ITEMS[instance.itemId]?.slot;
    if (!slot) return false;
    if (bagSlotFilter === 'all') return true;
    if (bagSlotFilter === 'accessory1') return slot?.startsWith('accessory');
    return slot === bagSlotFilter;
  });

  const wornItems=Object.values(activeChar?.gear || {}).filter(instance=>instance && GEAR_ITEMS[instance.itemId]);
  const refineChoices=availableForgeItems(activeChar);
  const candidates=bagOrder==='rank'?[...filteredInstances].sort((a,b)=>(b.refine||0)-(a.refine||0)||GEAR_ITEMS[a.itemId].name.localeCompare(GEAR_ITEMS[b.itemId].name)):
    bagOrder==='name'?[...filteredInstances].sort((a,b)=>GEAR_ITEMS[a.itemId].name.localeCompare(GEAR_ITEMS[b.itemId].name)||(b.refine||0)-(a.refine||0)):
    filteredInstances;
  const variants=groupEquipmentCopies(candidates);
  const paged=stationPage(variants,bagPage,'bag'); bagPage=paged.page;
  const gearInstances=bagStation==='cards' ? '' : paged.rows.map((copies,index)=>{
    const instance=copies.find(copy=>copy.uid===bagInspectUid)||copies[0];
    return equipmentTile(GEAR_ITEMS[instance.itemId],instance,copies.length,
      `data-bag-inspect="${esc(instance.uid)}" aria-pressed="${instance.uid===bagInspectUid}"`,'bag-variant-'+index);
  }).join('') || '<p class="muted">No items in this view.</p>';

  const storedGear = Object.entries(state.inventory.equipment).filter(([id, count]) => id !== 'training' && count > 0)
    .map(([id, count]) => `<div class="inventory-row item-preview-row">${itemPreview(EQUIPMENT[id].name,relicPreviewIcon(id),`${number(count)} stored`,[EQUIPMENT[id].description])}</div>`).join('');
  const refinedGear = Object.entries({...state.inventory.socketed,...state.inventory.rankedSocketed}).filter(([, count]) => count > 0).map(([key, count]) => {
    const { item, card, rank, cardStars } = gearVariant(key);
    return `<div class="inventory-row item-preview-row">${itemPreview(`${rank ? '+' + rank + ' ' : ''}${EQUIPMENT[item].name}`,relicPreviewIcon(item),`${number(count)} stored${card ? ` · ${cardSocketLabel(card,cardStars)}` : ''}`,[EQUIPMENT[item].description,rank ? `Refinement: +${rank}` : '',card ? `Socketed: ${cardSocketLabel(card,cardStars)}` : ''])}</div>`;
  }).join('');

  const refineOres = ['phracon', 'emveretarcon', 'oridecon', 'elunium', 'bradium', 'carnium'].map(id => {
    const icon = supplyIconPath(ITEMS[id].roId);
    return `<div class="inventory-row">${icon ? `<img class="gear-icon" src="${esc(icon)}" alt="" width="24" height="24">` : ''}<div><strong>${ITEMS[id].name}</strong></div><span>×${number(state.inventory.items[id] || 0)}</span></div>`;
  }).join('');
  const exchanger=findOreExchanger(state.characters,activeChar);
  const refineExchanges = Object.entries(ORE_EXCHANGE_PAIRS).map(([from, to]) => {
    const icon = supplyIconPath(ITEMS[to].roId);
    const blocked=oreExchangeBlock(state.inventory,exchanger,from,to),max=oreExchangeMax(state.inventory,exchanger,from,to);
    const batchCost=n=>`${number(ORE_EXCHANGE_COST.items*n)} ${ITEMS[from].name} + ${number(ORE_EXCHANGE_COST.zeny*n)} Zeny`;
    return `<article class="ore-exchange-recipe" data-ore-recipe="${from}" data-ore-to="${to}">
      <div class="ore-exchange-heading">${icon ? `<img class="gear-icon" src="${esc(icon)}" alt="" width="24" height="24">` : ''}<div><strong>${ITEMS[to].name}</strong><small>${batchCost(1)} each</small></div></div>
      <div class="ore-exchange-controls">
        <label>Quantity <input aria-label="${ITEMS[to].name} quantity" data-ore-quantity type="number" inputmode="numeric" min="1" max="${Math.max(1,max)}" step="1" value="1" ${blocked?'disabled':''}></label>
        <button type="button" class="primary" data-refine-convert="${from}" aria-label="Exchange for ${ITEMS[to].name}" ${blocked?'disabled':''}>Exchange</button>
        <button type="button" data-refine-convert="${from}" data-ore-all data-ore-all-quote="${max}" aria-label="Exchange all for ${ITEMS[to].name}" ${max?'':'disabled'}>Exchange all${max?` (${number(max)})`:''}</button>
      </div>
      <small class="ore-exchange-quote" data-ore-quote role="status">${esc(blocked||'Total: '+batchCost(1))}</small>
      ${max?`<small class="ore-exchange-max">All: ${batchCost(max)}${exchanger!==activeChar?` · ${esc(exchanger.name)} can exchange at camp.`:''}</small>`:''}
    </article>`;
  }).join('');
  const materialNames = new Set([...Object.keys(state.inventory.materials), ...Object.keys(ORE_INFO)]);
  const materials = [...materialNames].sort((a, b) => a.localeCompare(b)).map(name => {
    const icon = supplyIconPath(name);
    return `<div class="inventory-row">${icon ? `<img class="gear-icon" src="${esc(icon)}" alt="" width="24" height="24">` : ''}<div><strong>${esc(name)}</strong><p>${ORE_INFO[name]?.description || 'Field crafting material.'}</p></div><span>×${number(state.inventory.materials[name] || 0)}</span></div>`;
  }).join('');
  if(bagStation==='refining'){
    const name={refine:'Refine',enchant:'Enchant',exchange:'Exchange'}[forgeSection]||'Refine';
    let content;
    if(forgeSection==='exchange'){
      content=`<div class="station-ledger">${charPicker}<strong>${number(state.inventory.zeny)} Zeny</strong></div>
        <div class="exchange-desk"><section class="craft-detail"><h3>Advanced ore exchange</h3><p>Trade three Oridecon or Elunium and 50,000 Zeny for one advanced ore.</p>${refineExchanges}</section>
        <section class="craft-detail"><h3>Ore in your bag</h3><div class="camp-forge-ores">${refineOres}</div></section></div>`;
    }else{
      const choices=forgeSection==='enchant'?refineChoices.filter(instance=>normalEnchantOptions(GEAR_ITEMS[instance.itemId]).length):refineChoices;
      if(!choices.some(instance=>instance.uid===bagInspectUid))bagInspectUid=choices[0]?.uid||'';
      const selected=choices.find(instance=>instance.uid===bagInspectUid);
      content=workstation({name,owner:`${charPicker}<strong>${number(state.inventory.zeny)} Zeny</strong>`,picker:forgePicker(activeChar,choices),
        detail:forgeSection==='enchant'?dedicatedEnchant(activeChar,selected):forgePanel(activeChar,atCamp,choices)+relicRefinement(activeChar)});
    }
    showModal(name,content+modalError,'CAMP',{hub:forgeSection});
    if(forgeSection==='refine')primeForgeAudio();
    return;
  }
  const potions = bagStation==='travel' ? travelSupplies(activeChar) : '';
  const worn=wornItems.map(instance=>gearInstanceRow(instance,`Equipped by ${activeChar.name}`)).join('');
  const modes=[['equipment','Equipment'],['travel','Supplies'],['cards','Owned cards']];
  const modeLabel=modes.find(([key])=>key===bagStation)?.[1] || 'Equipment';
  const bagCards=bagStation==='cards';
  const bagNav=bagCards?'<nav class="redesign-subnav"><button type="button" aria-pressed="true" disabled>Owned cards</button><button type="button" data-codex-mode="album">Album &amp; Decks</button></nav>':'';
  const bagFilters=bagStation==='equipment'?`<div class="bag-slot-filters" role="group" aria-label="Filter bag by equipment slot">${slotFilters.map(([id,label,count])=>`<button type="button" class="bag-filter-pill ${bagSlotFilter===id?'is-on':''}" data-bag-slot-filter="${id}">${esc(label)} <span>${count}</span></button>`).join('')}</div>`:'';
  const bagItems=bagCards
    ? `<p class="tiny muted">Upgrade loose cards from 0★ to 3★ using same-card duplicates. Socket eligible gear from an adventurer’s Gear tab at camp.</p>${cardRows(null,{ownedOnly:true})}`
    : `<div class="redesign-split" data-inspection-layout><div class="redesign-browser">
        <div class="bag-compare-bar"><p class="tiny muted">${number(variants.length)} variants · ${number(candidates.length)} copies. Select a tile to inspect or equip.</p><label>Sort by <select data-bag-sort><option value="slot" ${bagOrder==='slot'?'selected':''}>Bag order</option><option value="name" ${bagOrder==='name'?'selected':''}>Item name</option><option value="rank" ${bagOrder==='rank'?'selected':''}>Highest refine</option></select></label></div>
        <div class="equipment-tile-grid">${gearInstances}</div>${paged.controls}</div>
      <aside class="redesign-inspector" aria-label="Selected owned item"><button type="button" class="redesign-inspect-back" data-inspect-back>‹ Back to bag</button><div id="bag-item-preview" class="station-item-preview bag-equip-preview">${bagItemPreview(activeChar,bagInspectUid)}</div></aside></div>`;
  const wornMarkup=bagStation==='equipment'&&worn?`<h4>Equipped by ${esc(activeChar.name)}</h4><div class="bag-worn-previews">${worn}</div>`:'';
  const storedMarkup=bagStation==='equipment'&&(storedGear||refinedGear)?`<h4>Insignias &amp; Relics</h4>${storedGear}${refinedGear}`:'';
  const bagSection=bagStation==='travel'
    ? `<section class="bag-section bag-section-wide camp-panel bag-travel-supplies">${potions}</section>`
    : `<section class="bag-section bag-section-wide camp-panel">
        <div class="bag-section-head">
          ${campDeskHeading('01',modeLabel,`Personal Bag · ${number(ownedEquipmentCount(state))} / ${number(EQUIPMENT_COUNT_LIMIT)} owned (bag + equipped)`)}
          <div class="bag-head-btns">
            <button type="button" class="bag-open-equipment" data-bag-equipment ${selectedUnits.length !== 1 && !activeChar ? 'disabled' : ''}>Manage ${esc(activeChar?.name || 'selected adventurer')}’s gear</button>
            <button type="button" data-modal-action="shop">Camp Merchant ↗</button>
          </div>
        </div>
        ${bagFilters}${bagItems}${wornMarkup}${storedMarkup}
      </section>`;
  const packed=`${bagStation==='travel'?charPicker:''}${bagNav}<div class="bag-grid">${bagSection}</div>${modalError}`;
  const hub=bagStation==='travel'?'supplies':bagStation==='cards'?'cards':'bag';
  showModal(hub==='supplies'?'Travel supplies':hub==='cards'?'Cards':'Personal Bag',campJournal('bag','Personal Bag','Inspect shared inventory and compare equipment for an adventurer.',
    gearIconPath(GEAR_ITEMS.cotton_shirt),[['Personal Purse',`${number(state.inventory.zeny)}z`],['Stored gear',number(allInstances.length)],['Adventurers',`${state.characters.length} / 5`]],packed),
    'BAG · SHARED INVENTORY', {hub});

  if(bagStation==='refining')primeForgeAudio();
}
function rename() {
  const c = selectedCharacters()[0]; if (!c || selected.size !== 1) return toast('Choose one adventurer to rename.');
  showModal('A name for their story.', `<form id="rename-form"><label for="rename-name" class="form-label">Adventurer name</label><input type="text" id="rename-name" name="name" maxlength="20" required value="${esc(c.name)}">${modalError}<div class="modal-footer"><button class="primary">Save name</button></div></form>`);
  $('rename-form').onsubmit = e => { e.preventDefault(); issue({ type: 'rename', name: new FormData(e.currentTarget).get('name') }, { close: true }); };
}
function download(text, filename) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportCurrentSave() {
  // Export the live snapshot directly; storage quota, cloud access and a
  // pending upload must never prevent downloading the in-memory progress.
  if(!state||settling||resumeJob){toast('Wait for farming catch-up before downloading your backup.');return false;}
  try{
    download(encodeSave(towerSaveProjection(state),tabAway.checkpoint??Date.now()),'ragna-tactics-save.json');
    toast('Backup download requested. Check your browser downloads.');
    return true;
  }catch{toast('Could not start the backup download. Keep this tab open and try again.');return false;}
}
// ---------------------------------------------------------------------------
// GM tools
// ---------------------------------------------------------------------------
function showGm() {
  if (!gmEnabled) return;
  const c = selectedCharacters()[0] || state.characters[0];
  if (c && !selected.has(c.id)) selected = new Set([c.id]);
  const mapId = renderer.mapId;
  showModal('GM tools', gmPanel({
    characters: state.characters,
    selectedId: c?.id,
    mapId,
    mapName: MAPS[mapId]?.name,
    zeny: state.inventory.zeny,
    fxCount: 176, grantTypes: currentSession?.mode==='cloud'&&currentSession.isGm===true?GM_GRANT_TYPES:[],
  }), 'DEVELOPER PLAYGROUND');
  modal.classList.add('gm-dialog');
  modal.dataset.page = 'gm';
  gmRefresh();
}
// The panel is re-rendered after every action so the stats it reports stay live.
function gmRefresh() {
  if (!modal.open || modal.dataset.page !== 'gm') return;
  const c = selectedCharacters()[0] || state.characters[0];
  $('modal-body').innerHTML = gmPanel({
    characters: state.characters, selectedId: c?.id, mapId: renderer.mapId,
    mapName: MAPS[renderer.mapId]?.name, zeny: state.inventory.zeny, fxCount: 176, grantTypes: currentSession?.mode==='cloud'&&currentSession.isGm===true?GM_GRANT_TYPES:[],
  });
  mountGmTargetedGrant();
}
// Confirm is bound to this panel and current cloud GM session. A revoked
// role, closed panel, account switch, or active save conflict stops the grant.
let gmGrantBusy = false;
function mountGmTargetedGrant(){
  const pane=$('modal-body').querySelector('[data-gm-targeted]');
  if(!pane)return;
  const session=currentSession;
  if(session?.mode!=='cloud'||session.isGm!==true){pane.remove();return;}
  const get=name=>pane.querySelector(`[data-gm-grant-${name}]`);
  const kind=get('kind'),search=get('search'),item=get('item'),qty=get('quantity'),status=get('status'),row=get('confirm-row');
  const review=get('review'),confirm=get('confirm'),cancel=get('cancel');
  let quote=null;
  const here=()=>pane.isConnected&&modal.open&&!modal.classList.contains('is-closing')&&modal.dataset.page==='gm'&&session===currentSession&&ready&&gmEnabled;
  const clear=()=>{quote=null;row.hidden=true;status.textContent='';};
  function refresh(){
    clear();
    const last=item.value;
    search.disabled=item.disabled=kind.value==='zeny';
    qty.readOnly=kind.value==='gear';
    if(qty.readOnly)qty.value='1';
    item.replaceChildren(new Option(kind.value==='zeny'?'Zeny':'Choose an item…',''));
    for(const entry of gmGrantSearch(kind.value,search.value))item.add(new Option(entry.name,entry.id));
    if([...item.options].some(o=>o.value===last))item.value=last;
  }
  kind.onchange=()=>{search.value='';refresh();};
  search.oninput=refresh;item.onchange=qty.oninput=clear;cancel.onclick=clear;
  review.onclick=()=>{
    if(!here()||gmGrantBusy)return;
    try {
      quote=gmGrantQuote(state,{kind:kind.value,id:item.value,amount:qty.valueAsNumber});
      row.hidden=false;
      status.textContent=`Add ${quote.amount.toLocaleString()} × ${quote.name} to this account’s save?`;
    }catch(e){clear();status.textContent=e.message;}
  };
  confirm.onclick=async()=>{
    const requested=quote;
    if(!requested||gmGrantBusy||!here())return;
    gmGrantBusy=true;confirm.disabled=true;
    try{
      const player=await cloudMe(getApiBase(localStorage),session.token);
      if(!here()||quote!==requested||document.hidden)return;
      if(player?.isGm!==true||player.username?.toLowerCase()!==session.profileId||!cloudReady()||!writable||
        settling||resumeJob||cardCommitPending||releaseSaving||exitSyncAttempt||towerLive){
        clear();status.textContent='Could not verify a writable GM save. Sign in again before granting.';return;
      }
      const original=state;
      state=stageGmGrant(state,requested,Date.now());
      noteCloudProgress(true); // Materials and loose cards also count as unsynced progress.
      if(!persist()){
        state=original;clear();status.textContent='Could not store the grant. No item was added.';return;
      }
      clear();renderUI();
      status.textContent='Added. Confirming the cloud save…';
      const synced=await syncCloudSave(true);
      if(here())status.textContent=synced?'Added and cloud save confirmed.':'Added, but cloud save is not confirmed. Check Save Status before leaving.';
    }catch(e){if(here()){clear();status.textContent=e.message||'Could not confirm the grant.';}}
    finally{gmGrantBusy=false;confirm.disabled=false;}
  };
  refresh();
}
// A GM action always runs through `command()`, so the save stays valid.
function gmAction(action, extra = {}) {
  const c = selectedCharacters()[0] || state.characters[0];
  const ids = c ? [c.id] : [];
  const message = command(state, { type: 'gm', action, ids, mapId: renderer.mapId, ...extra });
  if (message) error(message);
  else { persist(); }
  renderUI(); gmRefresh();
  return !message;
}
// Where to play gallery effects: the middle of the party on this field, or the
// field's own centre when nobody is deployed.
function gmOrigin() {
  const here = state.characters.filter(c => c.mapId === renderer.mapId);
  if (here.length) return { x: here.reduce((sum, c) => sum + c.x, 0) / here.length, y: here.reduce((sum, c) => sum + c.y, 0) / here.length };
  return { x: 0, y: 0 };
}
function toggleGm(on) {
  gmEnabled = on;
  $('gm-button').hidden = !on;
  if (!on) { gmConsole?.close(); toast('GM tab hidden.'); }
  else toast('GM tools enabled.');
}
function openGmConsole() {
  if (!gmEnabled) return;
  if (!gmConsole) {
    gmConsole = mountGmConsole($('gm-console'), {
      run: handleGmConsoleCommand,
      onPanel: () => { gmConsole?.close(); showGm(); },
    });
  }
  gmConsole.open();
}
// Console commands map onto the same GM actions as the panel buttons.
// Console-local commands (whoami/save/panel/logout/hide) are handled here.
async function handleGmConsoleCommand(parsed) {
  if (parsed.name === 'whoami') {
    const s = currentSession || testSession();
    return `Signed in as ${s.username} (${s.mode}) · GM: ${gmEnabled ? 'on' : 'off'} · Saves every minute + on every order.`;
  }
  if (parsed.name === 'save') {
    const result=await saveForRelease(); result.release?.();
    return result.ok ? (currentSession?.mode==='cloud'?'Cloud save confirmed.':'Saved in this browser.') : exitSaveMessage(result);
  }
  if (parsed.name === 'panel') { gmConsole?.close(); showGm(); return 'Opened the full GM panel.'; }
  if (parsed.name === 'hide') { toggleGm(false); return 'GM tab hidden.'; }
  if (parsed.name === 'logout') { gmConsole?.close(); showLeaveDialog(); return 'Review the leave dialog.'; }
  const mapped = gmActionFor(parsed);
  if (!mapped) return `No GM action for "${parsed.name}". Type "help".`;
  const extra = { ...mapped.extra };
  if (['fx-all', 'fx-one'].includes(mapped.action)) extra.point = gmOrigin();
  const ok = gmAction(mapped.action, extra);
  return ok ? `Done: ${parsed.name}.` : 'Command failed — see the message above.';
}
function showLeaveDialog(result=null) {
  const failed=!!result;
  showModal('Leave Ragna Tactics?', `
    <p id="leave-status" role="status">${failed?esc(exitSaveMessage(result)):'We’ll make a quick save before returning to sign-in.'}</p>
    ${failed?(result.localSaved?'<p class="tiny muted">The device copy stays in this browser. Other browsers and devices won’t see it until cloud sync is confirmed.</p>':'<p class="tiny muted">Leave anyway returns to sign-in without a confirmed cloud save. Unsaved progress may be lost.</p>'):''}
    <div class="modal-footer">
      <button type="button" data-modal-action="leave-cancel">Keep playing</button>
      ${failed?'<button type="button" data-modal-action="export">Download backup</button>':''}
      ${result?.reason==='conflict'?'<button type="button" data-modal-action="cloud-review">Compare cloud and device saves</button>':''}
      ${failed?(result.localSaved?'<button type="button" data-modal-action="leave-device">Use device save &amp; leave</button>':'<button type="button" data-modal-action="leave-anyway">Leave anyway</button>'):''}
      <button class="primary" type="button" data-modal-action="leave-confirm">${failed?'Retry save &amp; leave':'Save &amp; leave'}</button>
    </div>`,'EXPEDITION CAMP');
  modal.dataset.page='leave';
  modal.querySelector('[data-modal-action="leave-cancel"]')?.focus({preventScroll:true});
}
function saveReviewSummary(label,checkpoint){
  const data=checkpoint.state;
  const roster=data.characters.map(c=>`${esc(c.name)} (Lv. ${c.level})`).join(', ');
  const detail=[`${Number(data.inventory.gearItems?.length??0).toLocaleString()} gear items`,
    `${Number(data.inventory.zeny??0).toLocaleString()} Zeny`,`${Number(data.milestones?.enemiesDefeated??0).toLocaleString()} defeats`].join(' · ');
  return `<section class="milestone-note"><h3>${label}</h3><p>${esc(new Date(checkpoint.savedAt).toLocaleString())}</p><p>${roster}</p><p>${esc(detail)}</p></section>`;
}
function renderCloudReview(review,message=''){
  const have=Boolean(review.remote);
  showModal('Cloud and device saves differ',`
    <p id="save-resolution-status" role="status">${esc(message||'Choose only if the device copy is the progress you want in the cloud.')}</p>
    ${have?saveReviewSummary('This device',review.device)+saveReviewSummary('Currently in the cloud',review.remote):''}
    ${have?'<p>Saving this device to the cloud replaces the cloud copy. The game keeps a backup of both on this browser before writing. You can also download the existing cloud copy.</p>':''}
    <div class="modal-footer"><button type="button" data-modal-action="cloud-review-back">Keep both for now</button>
    ${have?'<button type="button" data-modal-action="cloud-review-export">Download cloud copy</button><button type="button" class="primary" data-modal-action="cloud-review-confirm">Save this device to cloud</button>':''}
    </div>`,'CLOUD SAVE');
  modal.dataset.page='cloud-resolution';
  modal.querySelector('[data-modal-action="cloud-review-back"]')?.focus({preventScroll:true});
}
function closeCloudReview(){
  if(cloudResolution?.busy)return;
  cloudResolution=null;releaseSaving=false;
  showLeaveDialog({reason:'conflict',localSaved:durableOnDevice()});
}
async function openCloudReview(){
  if(cardCommitNeedsReload){error('Reload to verify the pending card change before comparing saves.');return;}
  if(releaseSaving||!canSaveRelease()||!hasCloudProgress()||cloudSyncing||exitSyncAttempt){toast('Wait for the current save or catch-up to finish, then compare.');return;}
  const session=currentSession, key=currentKeys, api=getApiBase();
  releaseSaving=true;
  const review={session,key,busy:false};
  cloudResolution=review;
  renderCloudReview(review,'Checking the cloud copy…');
  try {
    review.rawDevice=encodeSave(towerSaveProjection(state),tabAway.checkpoint??Date.now());
    review.device=decodeSave(review.rawDevice);
    const profile=await cloudMe(api,session.token,cloudReviewFetch,cardProfileOptions);
    if(cloudResolution!==review||session!==currentSession||key!==currentKeys)return;
    if(profile?.username?.toLowerCase()!==session.profileId||!supportsSaveCheckpoint(profile)||(isProtectedCardSave(key)&&!supportsCardSave(profile)))
      throw new Error('The secure cloud-save check is unavailable. Neither save was changed.');
    if(supportsCardSave(profile)&&!isProtectedCardSave(key))throw new Error('Reload before comparing saves so the card-compatible browser checkpoint can be verified.');
    const result=await cloudGetSave(api,session.token,session.slot,cloudReviewFetch,cardReadOptions(supportsCardSave(profile),true));
    if(cloudResolution!==review||session!==currentSession||key!==currentKeys)return;
    if(!Number.isSafeInteger(result?.checkpoint)||result.checkpoint<=0)
      throw new Error('Could not verify the current cloud save. Neither save was changed.');
    review.rawRemote=JSON.stringify(result.envelope);
    review.remote=decodeSave(review.rawRemote);
    review.checkpoint=result.checkpoint;
    review.codec=profile.saveCodec;
    review.cardCapable=supportsCardSave(profile);
    renderCloudReview(review);
  } catch(error){
    if(cloudResolution===review)renderCloudReview(review,error?.status?'Could not read the cloud save. Neither copy was changed.':error.message);
  }
}
async function commitCloudReview(){
  const review=cloudResolution;
  if(!review?.remote||review.busy||review.session!==currentSession||review.key!==currentKeys||!writable)return;
  review.busy=true;
  modal.setAttribute('aria-busy','true');
  modal.querySelectorAll('button').forEach(button=>{button.disabled=true;});
  $('save-resolution-status').textContent='Keeping both copies before updating the cloud…';
  let attempted=false, complete=false, latest=false;
  try{
    // Archive both exact pre-resolution snapshots in dedicated device rows.
    // Do not issue a PUT unless both strict IDB transactions completed.
    const archived=await waitForExitStep(async()=>{
      await Promise.all([
        overflowSaves.put(review.key.saveKey+':before-cloud-resolution',review.rawDevice,{held:false}),
        overflowSaves.put(review.key.saveKey+':before-cloud-' + review.checkpoint,review.rawRemote,{held:false}),
      ]);
      return true;
    },5000);
    if(archived!==true)throw new Error('Could not save both backups.');
    if(cloudResolution!==review||review.session!==currentSession||review.key!==currentKeys||
       savedProgressKey(towerSaveProjection(state))!==savedProgressKey(review.device.state)){
      throw new Error('Device progress changed. Compare again before replacing the cloud.');
    }
    const api=getApiBase(), session=review.session;
    const envelope=JSON.parse(review.rawDevice);
    envelope.savedAt=Date.now();
    $('save-resolution-status').textContent='Updating the cloud copy…';
    noteCloudProgress();
    const coveredProgress=cloudSaveGuard.revision;
    const options=accountCardCloudOptions(review.key,review.cardCapable,true,review.checkpoint);
    if(!options||(!isProtectedCardSave(review.key)&&hasProtectedCardProgress(envelope.state)))throw new Error('A compatible cloud save is required.');
    attempted=true;
    const ack=await cloudPutSave(api,session.token,session.slot,envelope,cloudReviewFetch,{codec:review.codec,...options});
    if(ack?.ok!==true||ack.savedAt!==envelope.savedAt||!Number.isSafeInteger(ack.checkpoint)||ack.checkpoint<=review.checkpoint){
      throw new Error('Cloud confirmation was incomplete. Compare again before trying another write.');
    }
    const saved=await cloudGetSave(api,session.token,session.slot,cloudReviewFetch,cardReadOptions(review.cardCapable,true));
    const verified=decodeSave(JSON.stringify(saved.envelope));
    if(saved.checkpoint!==ack.checkpoint||verified.savedAt!==envelope.savedAt||
       savedProgressKey(verified.state)!==savedProgressKey(review.device.state))
      throw new Error('Could not verify that version in the cloud. Compare again before trying another write.');
    if(cloudResolution!==review||session!==currentSession||review.key!==currentKeys)return;
    noteCloudProgress();
    cloudConflict=false;cloudConflictGuard=true;cloudToken=saved.checkpoint;cloudWriteAllowed=true;cardSaveCapable=review.cardCapable;
    negotiatedSaveCodec=review.codec??null;
    await rememberCheckpoint(currentKeys,cloudToken);
    latest=savedProgressKey(towerSaveProjection(state))===savedProgressKey(review.device.state);
    cloudSaveGuard.confirm(coveredProgress);
    if(latest){
      checkpointRevision++;checkpointProgress=cloudSaveGuard.revision;
      cloudCheckpointRevision=checkpointRevision;cloudOnlyAckRevision=checkpointRevision;
      clearUnconfirmedExit(savedDevice,currentKeys);
    }else{
      cloudCheckpointRevision=-1;cloudOnlyAckRevision=-1;
    }
    $('save-status').textContent=latest?'Cloud save confirmed':'Cloud copy updated · newer progress pending';
    complete=true;
  }catch(error){
    if(cloudResolution===review){
      // A failed/uncertain request cannot be replayed from the old review.
      // Reopen it to compare a fresh server version.
      review.remote=null;
      renderCloudReview(review,error?.status===409
        ? 'The cloud save changed while you reviewed it. Neither of these copies was overwritten. Close this panel and compare again.'
        : attempted?'The cloud write could not be verified. Both device backups are kept. Close this panel and compare again.'
          :'Could not keep both device backups. The cloud copy was not replaced.');
    }
  }finally{
    review.busy=false;modal.removeAttribute('aria-busy');
    $('modal-close').disabled=false;
    if(complete){cloudResolution=null;releaseSaving=false;closeModal();toast(latest?'Cloud save updated and verified.':'Cloud save updated. Newer progress still needs to sync.');}
  }
}
async function finishLeave({confirmed,localSaved}) {
  clearOwnerMonitor(); ownerMonitorSession = null;
  const session=currentSession;
  if(!confirmed&&session?.mode==='cloud')holdUnconfirmedExit(savedDevice,currentKeys);
  stopReleasePrompt();
  tavern?.close();
  stopWorldChat();
  clearAccountChat();
  let revoked=false;
  if(session?.mode==='cloud'&&session.token&&!cloudSyncing){
    revoked=await waitForExitStep(async()=>{
      const response=await cloudLogout(getApiBase(),session.token);
      return response?.ok===true;
    },2500);
  }
  // Save was confirmed or the player explicitly accepted leaving anyway.
  // Never present an unacknowledged server revocation as a server sign-out.
  if(session?.mode==='cloud'&&(!revoked||!confirmed)){
    const notice=[
      !revoked?'Signed out on this tab only. Server sign-out could not be confirmed.':'',
      !confirmed?(localSaved?'Cloud save not confirmed. Your browser copy has been kept.':'Cloud save not confirmed. Your latest progress may not have been saved.'):'',
    ].filter(Boolean).join(' ');
    try{sessionStorage.setItem(LEAVE_NOTICE_KEY,notice);}catch{}
  }
  cloudSaveGuard.enable(false);
  clearBrowserSession();
  const login=new URL(location.href);
  for(const key of ['skip-login','test','auth-preview','update-preview','tavern-preview','combat-sample','hud-demo','hud-sample','hud-landing'])login.searchParams.delete(key);
  login.searchParams.set('login','1');
  location.replace(login.href);
}
async function leaveGame(anyway=false, keepDevice=false) {
  if(leaveSaving||releaseSaving||modal.dataset.page!=='leave')return;
  leaveSaving=true;
  modal.setAttribute('aria-busy','true');
  modal.querySelectorAll('button').forEach(button=>{button.disabled=true;});
  $('leave-status').textContent=anyway?'Returning to sign-in…':'Saving your progress…';
  let result, navigating=false;
  try{
    if(keepDevice){
      releaseSaving=true;
      result={release:()=>{releaseSaving=false;},localSaved:false};
      if(canSaveRelease()){
        let saved=persist();
        if(!saved&&localSaveFailure==='local-full'){
          const candidate=prepareMemoryCloudSnapshot();
          saved=await waitForExitStep(()=>storeOverflowSnapshot(candidate),9000);
        }
        if(saved&&canSaveRelease()&&durableOnDevice()){
          await finishLeave({confirmed:false,localSaved:true});
          navigating=true;
        }else result.reason='local-failed';
      }else result.reason='busy';
    }else if(anyway){
      releaseSaving=true;
      result={release:()=>{releaseSaving=false;},localSaved:canSaveRelease()&&persist()};
      await finishLeave({confirmed:false,localSaved:result.localSaved});
      navigating=true;
    }else{
      result=await saveForRelease();
      if(result.ok){await finishLeave({confirmed:true,localSaved:result.localSaved});navigating=true;}
    }
  }catch{
    result={...result,reason:'unconfirmed'};
  }finally{
    if(!navigating){
      result?.release?.();leaveSaving=false;modal.removeAttribute('aria-busy');
      $('modal-close').disabled=false;
      showLeaveDialog(result||{reason:'unconfirmed'});
    }
  }
}
function openOwnerMonitor() {
  const session = currentSession;
  if (!session?.token || ownerMonitorSession !== session) return;
  showModal('GM Monitoring Console', ownerMonitorMarkup, 'ACCOUNT MONITORING');
  modal.dataset.page = 'owner-monitor';
  disposeOwnerMonitor = mountOwnerMonitor({root:$('owner-monitor'),apiBase:getApiBase(),token:session.token,
    stillAllowed:()=>currentSession===session&&ownerMonitorSession===session&&modal.open&&modal.dataset.page==='owner-monitor',
  });
}
function settings() {
  const gmAccount = Boolean(currentSession?.isGm);
  showModal('Your adventure, at your pace.', `<p>Your progress saves every minute, plus on every order and when you leave — ${currentSession && currentSession.mode !== 'test' ? `as <strong>${esc(currentSession.username)}</strong> ` : 'on this device'}. Export a copy to keep a backup or move to another browser. Multiplayer will arrive in a later phase.</p>
  <h3>Player help</h3><div class="settings-actions"><button type="button" data-hub-tab="help">Start Here</button></div>
  <h3>Interface theme</h3>
  <div class="theme-picker-grid" role="group" aria-label="Interface theme">
    <button type="button" class="theme-option-btn" data-theme-pick="dark" aria-pressed="${displaySettings.theme === 'dark'}">
      <strong>Slate Mist Glass</strong>
      <small>Translucent gunmetal grey-blue glass with luminous white-silver borders and porcelain primary pills.</small>
    </button>
    <button type="button" class="theme-option-btn" data-theme-pick="light" aria-pressed="${displaySettings.theme === 'light'}">
      <strong>RO Frosted Glass</strong>
      <small>Airy, translucent frosted mist-white &amp; soft steel-cerulean glass inspired by classic Ragnarok Online.</small>
    </button>
  </div>
  <h3>Save data</h3>
  <div class="settings-actions"><button data-modal-action="export">Export save</button><button data-modal-action="import">Import save</button><button data-modal-action="logout">Leave game</button></div><h3>Combat display</h3><div class="combat-settings"><label>Combat text <select id="combat-text"><option value="all">All hits</option><option value="highlights">Skill, critical, boss and healing</option><option value="hidden">Hide combat text</option></select></label><label><input type="checkbox" id="combat-shake"> Shake on critical hits and boss impacts</label><label><input type="checkbox" id="combat-sound"> All combat sound effects</label></div>
  <fieldset class="character-attack-settings"><legend>Character attack sounds</legend>
    <p>Mute basic attacks and offensive skill sounds only. Music and other sounds are unchanged.</p>
    <label><input type="checkbox" id="mute-character-attacks"> Mute all character attacks</label>
    <div class="character-attack-roster" role="group" aria-label="Mute individual characters">
      ${(state?.characters || []).map(c=>`<label><input type="checkbox" data-mute-character="${esc(c.id)}"> Mute ${esc(c.name)}</label>`).join('')}
    </div>
  </fieldset><h3>Chat layout</h3><div class="settings-actions"><button data-modal-action="reset-chat" title="Restore the default World-chat size, tab and filters">Reset chat layout</button></div><h3>Field commands</h3><div class="help-grid"><span><b>Click portrait / character</b> · Select</span><span><b>Shift + click</b> · Select several</span><span><b>Sheet button / C / Right-click</b> · Character sheet</span><span><b>Double-click portrait</b> · Follow on map</span><span><b>Right-click ground / M</b> · Move</span><span><b>Click enemy</b> · Focus target</span><span><b>H / R</b> · Hold / Resume farming</span><span><b>T</b> · Retreat</span><span><b>1–4 / F1–F4</b> · Selected adventurer’s hotbar</span><span><b>Scroll / + / −</b> · Zoom</span><span><b>Drag ground</b> · Pan camera</span><span><b>F / Esc</b> · Fit map / Cancel order</span></div><h3>While you’re away</h3><p>When the game tab is hidden or closed, ordinary farming is calculated on return from your last checkpoint, for up to four hours. It uses your teams’ actual combat rules, supplies, and tactics. Defeated characters stop earning. Use Revive now on the field roster to return to the map entrance for free, or let the 10-minute auto-revive timer do the same. Priest-tree resurrection skills revive allies where they fell. During MVP fights, entrance revives have a 60-second per-character cooldown. Boss expeditions return to camp without an offline boss reward. Keep just one game tab open.</p><p>Party members within 20 levels of the highest encounter contributor share one EXP pool; the pool gains 20% per additional eligible member. Monster level also affects Base and Job EXP: 0–10 levels above or up to 5 below gives 100%; 11–15 above gives 50%, and 16+ above gives none. Enemies 6–15 below give 75%, 16–30 below give 35%, and 31+ below give 10%. Material drops are unchanged. Training assignments earn 15% more Base EXP; gathering assignments collect double materials. No permanent death.</p><div class="milestone-note">First milestone: grow two Novices into first jobs, assemble a party, and defeat 35 enemies in Payon Forest to unlock another adventurer.</div>${gmAccount ? `<h3>Developer tools</h3><p>GM tools are a testing playground: a command console (top-bar GM button or <code>\`</code>) plus the full panel — max level, class changes, every skill, gear, milestones, field controls and a full skill-FX gallery. They are available because this account carries the GM flag.</p><div class="settings-actions"><button data-modal-action="gm">${gmEnabled ? 'Open GM console' : 'Open GM tools'}</button></div>` : ''}
  ${ownerMonitorSession && ownerMonitorSession===currentSession ? '<h3>Account monitoring</h3><div class="settings-actions"><button type="button" data-modal-action="owner-monitor">Open GM Monitoring Console</button></div>' : ''}
  <h3>Start over</h3><button class="danger-button" data-modal-action="reset" style="padding:10px 15px">Start a new save…</button>`, 'SETTINGS & FIELD GUIDE');
  $('combat-text').value = displaySettings.combatText;
  $('combat-shake').checked = displaySettings.cameraShake;
  $('combat-sound').checked = displaySettings.combatSound;
  $('combat-sound').onchange=()=>{
    displaySettings.combatSound=$('combat-sound').checked;
    combatAudio.setMuted(!displaySettings.combatSound);
    unlockCombatAudio();
    try { localStorage.setItem(DISPLAY_KEY, JSON.stringify(displaySettings)); } catch {}
  };
  $('mute-character-attacks').checked = displaySettings.muteCharacterAttacks;
  $('mute-character-attacks').onchange = () => {
    displaySettings.muteCharacterAttacks = $('mute-character-attacks').checked;
    applyAttackAudioSettings();
    try { localStorage.setItem(DISPLAY_KEY, JSON.stringify(displaySettings)); }
    catch { toast('Attack sound settings apply until you close this page.'); }
  };
  for (const input of modal.querySelectorAll('[data-mute-character]')) {
    const id = input.dataset.muteCharacter;
    input.checked = attackAudioMutes.has(id);
    input.onchange = () => {
      if (input.checked) attackAudioMutes.add(id); else attackAudioMutes.delete(id);
      applyAttackAudioSettings();
      try { localStorage.setItem(characterAudioKey(), JSON.stringify([...attackAudioMutes])); }
      catch { toast('Attack sound settings apply until you close this page.'); }
    };
  }
  const saveDisplay = () => {
    displaySettings.combatText = $('combat-text').value;
    displaySettings.cameraShake = $('combat-shake').checked;
    Object.assign(renderer, displaySettings);
    try { localStorage.setItem(DISPLAY_KEY, JSON.stringify(displaySettings)); }
    catch { toast('Display settings apply until you close this page.'); }
  };
  $('combat-text').onchange = saveDisplay;
  $('combat-shake').onchange = saveDisplay;
}
function offlineReport(report) {
  showModal('Welcome back, leader.', `<p>Your adventurers kept their assignments while you were away.${report.equipmentSkipped?` Skipped ${number(report.equipmentSkipped)} equipment drop${report.equipmentSkipped===1?'':'s'} because storage was full.`:''}${report.capped ? ` The ${OFFLINE_CAP_LABEL} limit was applied.` : ''} Boss expeditions require active play and returned to camp.</p><div class="report-stats"><div class="report-stat"><strong>${duration(report.seconds)}</strong><span>FARMING TIME</span></div><div class="report-stat"><strong>${number(report.kills)}</strong><span>ENEMIES DEFEATED</span></div><div class="report-stat"><strong>${number(report.zeny)}</strong><span>ZENY EARNED</span></div></div>${report.enchantKills&&fieldEnchantDust?`<p>${number(report.enchantKills)} defeats were added to your field Dust claim at the Forge.</p>`:''}${report.loot.length ? `<h3>Loot brought back</h3>${report.loot.map(drop => `<div class="inventory-row">${esc(drop.name)}<span>×${number(drop.count)}</span></div>`).join('')}` : ''}${report.characters.map(c => `<div class="inventory-row"><div>${esc(c.name)}<p>${c.levels ? `+${c.levels} Base levels · ` : ''}${c.jobLevels ? `+${c.jobLevels} Job levels · ` : ''}${Math.max(0,c.potions)} HP · ${Math.max(0,c.spPotions||0)} SP potions used</p></div><span>${c.status === 'down' ? 'Needs recovery' : c.status === 'camp' ? 'At camp' : 'On assignment'}</span></div>`).join('')}<div class="modal-footer"><button class="primary" id="continue-adventure">Continue adventure <span>↗</span></button></div>`, 'EXPEDITION REPORT');
  $('continue-adventure').onclick = closeModal;
}
// Only stop a silent worker. Reset the timer when replay progress advances so
// slow offline farming can finish without discarding the last checkpoint.
const ACTIVE_RETURN_STALL_MS = 120_000;
const LOGIN_CATCHUP_STALL_MS = 180_000;
// How long a return must take before the cover veil appears. A quick alt-tab is
// the common case and must not flash a loading screen; only a return that is
// genuinely slow enough to notice earns the cover. The dormant-monster band
// makes a one-minute replay cheap enough that it usually finishes first.
const ACTIVE_RETURN_VEIL_DELAY_MS = 2500;
const OFFLINE_WORKER_START_MS = 12_000;
function backgroundWorkerUrl(){
  const webkit=navigator.vendor==='Apple Computer, Inc.'&&navigator.userAgent.includes('AppleWebKit');
  return webkit?'/src/farm-worker-compat/offline-worker.js':'/src/offline-worker.js';
}
function backgroundReaderFlags(){
  return {soloMvpCatalog:soloSaveV2,stagedFieldCards:tracksStagedFieldCards(),fieldEnchantDust:tracksFieldEnchantDust(),
    forgeGearCatalog:unlocksForgeGear(),armoryGearCatalog:armoryAdmitted(),plainEnchantDrops,
    expandedSkillTraining:expandedSkillTraining(),jobCatchUpAdmission:jobCatchUpReady()};
}
function runCatchupWorker(payload,onProgress){
  let worker,deadline;
  const result = new Promise((resolve,reject) => {
    // Keep the same strict headers in WebKit: its Worker graph uses JS
    // mirrors of the same JSON data instead of JSON module imports.
    worker = new Worker(backgroundWorkerUrl(), {type:'module'});
    const unavailable=()=>reject(new Error('Background replay was unavailable.'));
    const arm=(ms)=>{clearTimeout(deadline);deadline=setTimeout(unavailable,ms);};
    const stall=payload.mode==='active-tab'?ACTIVE_RETURN_STALL_MS:LOGIN_CATCHUP_STALL_MS;
    let seen=0,started=false;
    worker.onmessage=({data})=>{
      if(!data||typeof data!=='object'){unavailable();return;}
      if(data.started===true){if(!started){started=true;arm(stall);}return;}
      if(Number.isFinite(data.progress)){
        if(data.progress>seen&&data.progress<=1){
          seen=data.progress;arm(stall);onProgress?.(seen);
        }
        return;
      }
      if(data.error||!data.state||(!data.activeTab&&!data.report))unavailable();
      else resolve(data);
    };
    worker.onerror=event=>{event.preventDefault?.();unavailable();};
    worker.onmessageerror=unavailable;
    arm(OFFLINE_WORKER_START_MS);
    worker.postMessage(payload);
  });
  return result.finally(()=>{clearTimeout(deadline);worker?.terminate();});
}
async function settle(elapsed, { activeTab = false, onProgress, beforeApply } = {}) {
  if (elapsed < 2) return null;
  settling = true;
  const original=state, session=currentSession;
  try{
    const payload={state:original,elapsed,...backgroundReaderFlags(),mode:activeTab?'active-tab':'offline'};
    let result;
    try{
      result=await runCatchupWorker(payload,onProgress);
    }catch{
      if(state!==original||currentSession!==session)throw new Error('The session changed during catch-up.');
      // A blocked, broken, or silent module Worker isn't a corrupted save.
      // Restart from the untouched checkpoint and use the same tick loop, in
      // small browser-thread slices. Never apply partial results from either run.
      onProgress?.(0);
      try{
        const copy=structuredClone(original);
        if(activeTab){
          const seconds=Math.min(elapsed,OFFLINE_CAP);
          await advanceCooperatively(copy,seconds,{effects:false,activeTabCatchup:true,onProgress});
          result={state:copy,report:null,activeTab:true,seconds,capped:elapsed>OFFLINE_CAP};
        }else{
          const report=await settleOfflineCooperatively(copy,elapsed,{onProgress});
          result={state:copy,report};
        }
      }catch{
        throw new Error(activeTab?'Expedition catch-up could not be calculated.':'Could not catch up on farming. Your last saved checkpoint is unchanged.');
      }
    }
    if(beforeApply)onProgress?.(1);
    // Login can calculate rewards in parallel with artwork, but adopts nothing
    // if startup fails. Other replay entry points have no additional gate.
    if(beforeApply)await beforeApply;
    if(state!==original||currentSession!==session)throw new Error('The session changed during catch-up.');
    state=result.state;
    // The Worker reports this limit across threads; the fallback records it
    // directly on its adopted copy (the live engine's WeakMap is the same).
    if(result.bagPickupLimit==='bytes'||result.report?.bagPickupLimit==='bytes')refreshBagCapacity(state);
    if(!activeTab&&elapsed>=30)offlineReport(result.report);
    return result;
  }finally{settling=false;}
}
function markBackgroundCheckpoint(now) {
  if (tabAway.hide(now) && !resumeJob && !releaseSaving) persist();
}
function reconcileTabVisibility() {
  if(!ready||!state||!writable)return;
  if(towerPilotLive||towerLive){
    if(towerPilotLive){towerPilotLive.client.markVisibilityChange();towerPilotLive.lastStepAt=performance.now();}
    lastTime=performance.now();accumulator=0;return;
  }
  if(soloActive)return;
  // Capture edges even if character state is locked by a cloud mutation.
  if (document.hidden) { markBackgroundCheckpoint(Date.now()); return; }
  tabAway.show(Date.now());
  if (cardCommitPending || cardCommitNeedsReload || releaseSaving || fieldAwardFreeze) return;
  if (resumeRetry) {
    if (!$('loading').querySelector('.recovery-actions')) offerResumeRetry();
  } else if (resumeJob) showBackgroundProgress();
  else void resumeHiddenProgress();
}
function offerResumeRetry() {
  $('background-progress')?.remove();
  const loading = $('loading');
  renderLoginLoading(loading, { phase:'Could not catch up. Your last saved checkpoint is unchanged.' });
  loading.setAttribute('aria-busy','false');
  loading.classList.add('loading-failed');
  const actions = document.createElement('div'); actions.className = 'recovery-actions';
  const retry = document.createElement('button'); retry.textContent = 'Retry catch-up';
  actions.append(retry); loading.append(actions);
  retry.onclick = () => {
    actions.remove(); loading.hidden = true; resumeRetry = false;
    void resumeHiddenProgress();
  };
  retry.focus();
}
function showBackgroundProgress(progress=0) {
  if (document.hidden) return;
  const previous = $('background-progress');
  const text = progress > 0 ? `Catching up on farming… ${Math.floor(progress*100)}%` : 'Catching up on farming…';
  if (previous && !previous.dataset.revealing) {
    if (progress > 0) previous.querySelector('[role="status"]').textContent=text;
    return;
  }
  previous?.remove();
  const status = document.createElement('div');
  status.id = 'background-progress'; status.className = 'background-resume';
  const label = document.createElement('span');
  label.setAttribute('role','status');
  label.textContent = text;
  status.append(label);
  $('battlefield').parentElement.append(status);
}
function revealBackgroundField() {
  const status = $('background-progress');
  if (!status) return;
  if (mapTransition || renderer.reducedMotion.matches || !status.animate) { status.remove(); return; }
  // Fade the veil only after the current field and minimap share a fresh frame.
  // Normal inputs and simulation are already available during this visual fade.
  status.dataset.revealing = 'true';
  status.querySelector('[role="status"]').removeAttribute('role');
  status.animate([{opacity:1},{opacity:0}], {duration:160,easing:'ease-out',fill:'forwards'})
    .finished.then(() => status.remove(), () => status.remove());
}
async function resumeHiddenProgress() {
  if (!ready || !writable || document.hidden || settling || resumeJob || resumeRetry || !tabAway.pending ||
      cardCommitPending || cardCommitNeedsReload || releaseSaving || fieldAwardFreeze) return;
  resumeJob = true;
  let completed = false, veilTimer;
  try {
    while (!document.hidden && tabAway.pending) {
      const batch = tabAway.next();
      const seconds = batch.ms / 1000;
      if (batch.elapsed >= 2000 && batch.ms < batch.elapsed)
        hiddenNotices.add(`Background catch-up reached the ${OFFLINE_CAP_LABEL} safety limit.`);
      if (!seconds) {
        tabAway.complete(batch);
        completed = true;
        continue;
      }
      const hasBossExpedition = state.characters.some(c => MAPS[c.mapId]?.boss);
      // Do not flash a full cover for normal quick returns. If a second
      // visibility event arrives mid-settlement it may still reveal the veil.
      clearTimeout(veilTimer);
      let progress = 0;
      veilTimer = setTimeout(() => {
        if (!document.hidden) $('save-status').textContent = 'Catching up on farming…';
        showBackgroundProgress(progress);
      }, ACTIVE_RETURN_VEIL_DELAY_MS);
      await settle(seconds, { activeTab:true, onProgress:value=>{
        progress=value;
        if ($('background-progress')) showBackgroundProgress(value);
      } });
      clearTimeout(veilTimer);
      resumeScenePending = true;
      if (hasBossExpedition) hiddenNotices.add('Boss expeditions returned to camp while the tab was hidden.');
      tabAway.complete(batch);
      completed = true;
    }
  } catch {
    // Do not resume normal ticks/saves on an older state with a new timestamp.
    // Keep the original pending cursor and retry that exact unpaid interval.
    resumeRetry = true;
  } finally {
    clearTimeout(veilTimer);
    if (completed) persist();
    resumeJob = false;
    lastTime = performance.now(); accumulator = 0;
  }
  if (document.hidden) return;
  if (resumeRetry) { offerResumeRetry(); return; }
  if (!resumeScenePending) $('background-progress')?.remove();
  renderUI();
  if (hiddenNotices.size) { toast([...hiddenNotices].join(' ')); hiddenNotices.clear(); }
}

document.addEventListener('click', event => {
  if(event.target.closest('[data-thanatos-assign]')&&ready&&renderer?.mapId==='thanatos-tower'){
    const hero=state.characters.find(c=>selected.has(c.id)&&c.mapId===renderer.mapId&&c.hp>0&&c.partyId)
      ||state.characters.find(c=>c.mapId===renderer.mapId&&c.hp>0&&c.partyId);
    if(hero)issue({type:'thanatos-assign-seals',id:hero.id},{quiet:true});
    return;
  }
  const mvpOrder = event.target.closest('[data-mvp-order]');
  if (mvpOrder && ready && renderer) {
    if (mvpOrder.dataset.mvpOrder === 'mvp-hold') issue({ type:'mvp-hold', mapId:renderer.mapId }, { quiet:true });
    else { orderMode = orderMode==='mvp-move' ? null : 'mvp-move'; renderUI(); }
    return;
  }
  const battlefieldNode = $('battlefield'), battlefieldRect = battlefieldNode?.getBoundingClientRect();
  const clickedWorldGate = !orderMode && event.target === battlefieldNode && battlefieldRect
    && renderer?.worldGateHit(event.clientX - battlefieldRect.left, event.clientY - battlefieldRect.top);
  if (activeMapRegion && !event.target.closest('#map-destinations, [data-map-region]') && !clickedWorldGate) closeMapRegion();
  if (!$('auto-popover').hidden && !event.target.closest('#auto-popover, #auto-battle')) closeAutoBattle();
  if (commandTab === 'party' && !event.target.closest('.command-deck, dialog')) closePartyTray();
  if (!state || !ready) return;
  // Skill training, combo slots, and auto-buff slots are reachable from both the Character panel and the Skills modal.
  const slotSelectEl = event.target.closest('[data-select-combo-slot], [data-select-buff-slot]');
  if (slotSelectEl && !event.target.closest('[data-combo-move], [data-buff-move], [data-workspace-cast], [data-workspace-buff]')) {
    const c = selectedCharacters()[0];
    if (!canEditFieldLoadout(c)) return;
    const isCombo = 'selectComboSlot' in slotSelectEl.dataset;
    const raw = isCombo ? slotSelectEl.dataset.selectComboSlot : slotSelectEl.dataset.selectBuffSlot;
    const previous = isCombo ? selectedComboSlot : selectedBuffSlot;
    const idx = raw === '' ? previous : Number(raw);
    if (idx === null) return;
    const open = raw !== '' && previous !== idx;
    selectedComboSlot = isCombo && open ? idx : null;
    selectedBuffSlot = !isCombo && open ? idx : null;
    refreshSkillSlotPicker(c, isCombo ? 'combo' : 'buff', idx, open, {keyboard: event.detail === 0});
    return;
  }
  if(event.target.closest('[data-review-full-skill-refund]')){
    const c=selectedCharacters()[0];
    if(c)openFullSkillRefund(c);
    return;
  }
  if(event.target.closest('[data-review-stat-reset]')){
    const c=selectedCharacters()[0];
    if(c)openStatResetReview(c);
    return;
  }
  const slotAssignEl = event.target.closest('[data-assign-combo-slot], [data-assign-buff-slot]');
  if (slotAssignEl) {
    const c = selectedCharacters()[0];
    if (!c) return;
    const isCombo = 'assignComboSlot' in slotAssignEl.dataset;
    const slotIndex = Number(isCombo ? slotAssignEl.dataset.assignComboSlot : slotAssignEl.dataset.assignBuffSlot);
    const skillId = slotAssignEl.dataset.skill;
    const ok = issue({ type: isCombo ? 'skill-slot' : 'skill-buff-slot', ids: [c.id], skillId, slotIndex }, { quiet: true });
    if (ok) {
      selectedComboSlot = null;
      selectedBuffSlot = null;
      refreshSkillSlotPicker(c, isCombo ? 'combo' : 'buff', slotIndex, false, {keyboard: event.detail === 0});
    }
    return;
  }
  if(event.target.closest('[data-auto-skill-review],[data-auto-skill-off]')){
    const c=selectedCharacters().length===1?selectedCharacters()[0]:null;
    if(!c)return;
    if(event.target.closest('[data-auto-skill-review]'))showAutoSkillReview(c);
    else if(issue({type:'skill-auto-disable',ids:[c.id]},{quiet:true})){
      if(modal.open&&modal.dataset.page==='skills')characterSkills(c);else renderWorkspace();
      toast('Automatic training is off; learned ranks stay.');
    }
    return;
  }
  const catchUpAction=event.target.closest('[data-catchup-select],[data-catchup-auto],[data-catchup-learn]');
  if(catchUpAction){
    const c=selectedCharacters().length===1?selectedCharacters()[0]:null;
    if(!c)return;
    let cmd;
    if(catchUpAction.dataset.catchupSelect!==undefined){
      cmd={type:'job-catch-up-select',stage:catchUpAction.dataset.catchupActive==='true'?null:catchUpAction.dataset.catchupSelect};
    }else if(catchUpAction.dataset.catchupAuto!==undefined){
      cmd={type:'job-catch-up-auto',stage:catchUpAction.dataset.catchupAuto,enabled:catchUpAction.dataset.catchupEnabled!=='true'};
    }else cmd={type:'job-catch-up-learn',stage:catchUpAction.dataset.catchupStage,skillId:catchUpAction.dataset.catchupLearn};
    if(issue({...cmd,ids:[c.id]},{quiet:true})){
      if(modal.open&&modal.dataset.page==='skills')characterSkills(c);else renderWorkspace();
    }
    return;
  }
  const skillAction = event.target.closest('[data-workspace-learn], [data-workspace-active], [data-workspace-cast], [data-workspace-buff]');
  if (skillAction) {
    const c = selectedCharacters()[0];
    if (!c) return;
    if (skillAction.dataset.workspaceBuff) {
      const id = skillAction.dataset.workspaceBuff;
      const remove = autoBuffSlots(c).includes(id);
      if (issue({ type: 'skill-buff-slot', ids: [c.id], skillId: id, remove }, { quiet: true })) {
        if (modal.open && modal.dataset.page === 'skills') characterSkills(c); else renderWorkspace();
      }
      return;
    }
    const id = skillAction.dataset.workspaceLearn || skillAction.dataset.workspaceActive || skillAction.dataset.workspaceCast;
    const type = skillAction.dataset.workspaceLearn ? 'skill-learn' : skillAction.dataset.workspaceCast ? 'skill-slot' : 'skill-active';
    const remove = type === 'skill-slot' && activeSlots(c).includes(id);
    const oldStage=type==='skill-learn'?skillRefundProgress(c)?.stage?.job:null;
    if (issue({ type, ids: [c.id], skillId: id, remove }, { quiet: true })) {
      const next=oldStage&&skillRefundProgress(c)?.stage?.job;
      if(next&&next!==oldStage&&skillJobFilter===oldStage)skillJobFilter=next;
      if (modal.open && modal.dataset.page === 'skills') {
        characterSkills(c);
        if(type==='skill-learn'){
          const button=modal.querySelector(`[data-workspace-learn="${CSS.escape(id)}"]:not(:disabled)`);
          (button||modal.querySelector('.sheet-page'))?.focus({preventScroll:true});
        }
      } else renderWorkspace();
    }
    return;
  }
  const comboControl = event.target.closest('[data-combo-move], [data-combo-preset], [data-combo-clear], [data-buff-move], [data-buff-preset], [data-buff-clear]');
  if (comboControl) {
    const c = selectedCharacters()[0];
    if (!c) return;
    let ok = false;
    if (comboControl.dataset.comboMove !== undefined) {
      ok = issue({ type: 'skill-reorder', ids: [c.id], skillId: comboControl.dataset.skill, delta: Number(comboControl.dataset.comboMove) }, { quiet: true });
    } else if (comboControl.dataset.comboPreset === 'auto') {
      ok = issue({ type: 'skill-preset', ids: [c.id] }, { quiet: true });
    } else if ('comboClear' in comboControl.dataset) {
      ok = issue({ type: 'skill-preset', ids: [c.id], skills: [] }, { quiet: true });
    } else if (comboControl.dataset.buffMove !== undefined) {
      ok = issue({ type: 'skill-buff-reorder', ids: [c.id], skillId: comboControl.dataset.skill, delta: Number(comboControl.dataset.buffMove) }, { quiet: true });
    } else if (comboControl.dataset.buffPreset === 'auto') {
      ok = issue({ type: 'skill-buff-preset', ids: [c.id] }, { quiet: true });
    } else if ('buffClear' in comboControl.dataset) {
      ok = issue({ type: 'skill-buff-preset', ids: [c.id], buffs: [] }, { quiet: true });
    }
    if (ok) {
      selectedComboSlot = null;
      selectedBuffSlot = null;
      if (modal.open && modal.dataset.page === 'skills') characterSkills(c); else renderWorkspace();
    }
    return;
  }
  // GM panel controls. Levels are read from the inputs; every other action is a
  // plain command. Kept ahead of the workspace handler so `data-gm` wins.
  const gmControl = event.target.closest('[data-gm], [data-gm-level]');
  if (gmControl) {
    const action = gmControl.dataset.gm;
    if (action === 'hide') { closeModal(); toggleGm(false); return; }
    if (action === 'set-levels') {
      const body = $('modal-body');
      const level = Number(body.querySelector('[data-gm-level="base"]')?.value);
      const jobLevel = Number(body.querySelector('[data-gm-level="job"]')?.value);
      gmAction('set-levels', { level, jobLevel }); return;
    }
    if (action === 'change-job') {
      const job = $('modal-body').querySelector('[data-gm-job]')?.value;
      if (job && gmAction('change-job', { job })) toast('Class changed.');
      return;
    }
    if (action === 'fx-one') {
      const fx = $('modal-body').querySelector('[data-gm-fx]')?.value;
      const point = gmOrigin();
      if (gmAction('fx-one', { fx, point })) toast('Playing ' + fx + '.');
      return;
    }
    if (action === 'fx-all') { if (gmAction('fx-all', { point: gmOrigin() })) toast('Playing every skill flourish.'); return; }
    if (action === 'respawn' || action === 'kill-field' || action === 'boss') { gmAction(action); return; }
    if (action === 'give-zeny') { gmAction(action, { amount: 1000000 }); return; }
    if (action) { gmAction(action); return; }
  }
  const themePick = event.target.closest('[data-theme-pick]');
  if (themePick) {
    const picked = setUiTheme(themePick.dataset.themePick);
    for (const btn of modal.querySelectorAll('[data-theme-pick]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.themePick === picked));
    }
    return;
  }
  if (event.target.closest('[data-open-guild-chat]')) {openGuildChatFromManagement(); return;}
  if(event.target.closest('[data-open-progression-guide]')) { playerHelp({progression:true}); return; }
  const hubTab = event.target.closest('[data-hub-tab]');
  if (hubTab) {
    const target = hubTab.dataset.hubTab;
    if (target===currentHubTab && hubTab.getAttribute('aria-current')==='page' && modal.open) return;
    if (target !== 'merchant') resetBulkSale();
    const bagPageFor=station=>{bagStation=station;bagPage=0;bag();};
    const routes = { more:showHudMore, merchant: shop,
      bag:()=>bagPageFor('equipment'),supplies:()=>bagPageFor('travel'),cards:()=>bagPageFor('cards'),
      materials:()=>storage('materials'),storage:showInsignias,
      refine:()=>openCampWorkbench('refine'),enchant:()=>openCampWorkbench('enchant'),exchange:()=>openCampWorkbench('exchange'),
      expeditions:()=>guildPanel({expeditions:true}),rewards:()=>storage('rewards'),bounties: bountyBoard, pets: petsModal, help: playerHelp, world: () => worldOverview(), atlas: () => showAtlas(false), guide: fieldGuide, book: collectionBook, guild: guildPanel, 'account-guild': showAccountGuild, 'account-friends':showAccountFriends };
    routes[target]?.();
    return;
  }
  const openSheetBtn = event.target.closest('[data-open-sheet]');
  if (openSheetBtn) {
    setSelection(openSheetBtn.dataset.openSheet);
    setWorkspace(true);
    return;
  }
  const ws = event.target.closest('#adventurer-panel button:not([data-pick-skill-build])');
  if (ws && ws.id !== 'workspace-close') {
    const c=selectedCharacters()[0], data=ws.dataset;
    if (data.workspaceHero) {
      const prevIdx = state.characters.findIndex(u => u.id === c?.id);
      const nextIdx = state.characters.findIndex(u => u.id === data.workspaceHero);
      setSelection(data.workspaceHero);
      if (prevIdx !== nextIdx) animateTabChange($('workspace-content'), nextIdx > prevIdx ? 1 : -1);
      return;
    }
    if (data.workspacePage) {
      const next=data.workspacePage, pane=$('workspace-content');
      const prevIdx=workspacePages.findIndex(([id])=>id===workspacePage);
      const nextIdx=workspacePages.findIndex(([id])=>id===next);
      const direction=nextIdx>prevIdx?1:-1, epoch=++workspaceTabEpoch;
      const change=()=>{
        if(epoch!==workspaceTabEpoch||!workspaceOpen)return;
        workspacePage=next; selectedComboSlot=null; selectedBuffSlot=null; renderWorkspace(); pane.scrollTop=0;
        if(prevIdx!==nextIdx)animateTabChange(pane,direction);
        $('workspace-tabs').querySelector('[aria-current]')?.focus({preventScroll:true});
      };
      if(next!==workspacePage&&(next==='gear'||workspacePage==='gear')&&!prefersReducedMotion()&&typeof pane.animate==='function'){
        const leaving=pane.animate([{opacity:1,transform:'translate3d(0,0,0)'},{opacity:.18,transform:`translate3d(${-direction*8}px,0,0)`}],{duration:135,easing:'ease-in'});
        leaving.finished.then(change,()=>{});
      }else change();
    } else if ('workspaceAutoGear' in data) {
      openAutoGearReview(c);
    } else if ('workspaceRefine' in data) {
      openCharacterRefinement(c);
    } else if ('socketPickerToggle' in data) {
      socketPicker.open=!socketPicker.open; renderWorkspace();
      ($('socket-card-search')||$('workspace-content').querySelector('[data-socket-picker-toggle]'))?.focus({preventScroll:true});
    } else if (data.socketPickerCard) {
      socketPicker.selected=data.socketPickerCard; renderWorkspace();
      $('workspace-content').querySelector('[data-socket-picker-card][aria-pressed="true"]')?.focus({preventScroll:true});
    } else if (data.socketPickerPage) {
      socketPicker.page+=Number(data.socketPickerPage);socketPicker.selected='';renderWorkspace();
      const buttons=[...$('workspace-content').querySelectorAll('[data-socket-picker-page]:not([disabled])')];
      (buttons.find(el=>el.dataset.socketPickerPage===data.socketPickerPage)||buttons[0])?.focus({preventScroll:true});
    } else if (data.gearBagMode) {
      gearBagMode=data.gearBagMode; workspaceGearFilters=newGearFilters(); renderWorkspace();
      $('workspace-content').querySelector('[data-gear-bag-mode][aria-pressed="true"]')?.focus({preventScroll:true});
    } else if (data.gearGroup) {
      workspaceGearFilters.open=ws.getAttribute('aria-expanded')==='true'?false:data.gearGroup; workspaceGearFilters.item=null; workspaceGearFilters.rollPage=0; renderWorkspace();
      [...$('workspace-content').querySelectorAll('[data-gear-group]')].find(el=>el.dataset.gearGroup===data.gearGroup)?.focus({preventScroll:true});
    } else if (data.gearRoll) {
      workspaceGearFilters.item=data.gearRoll; renderWorkspace();
      $('workspace-content').querySelector('[data-gear-roll][aria-pressed="true"]')?.focus({preventScroll:true});
    } else if (data.gearPage) {
      const key=data.gearPage;
      if(!['groupPage','rollPage','blockedPage'].includes(key))return;
      workspaceGearFilters[key]=Math.max(0,workspaceGearFilters[key]+Number(data.step));
      if(key==='groupPage'){workspaceGearFilters.open=false;workspaceGearFilters.rollPage=0;}
      if(key!=='blockedPage')workspaceGearFilters.item=null;
      renderWorkspace();
      const controls=[...$('workspace-content').querySelectorAll('[data-gear-page]')].filter(el=>el.dataset.gearPage===key&&!el.disabled);
      (controls.find(el=>el.dataset.step===data.step)||controls[0])?.focus({preventScroll:true});
    } else if (data.skillFilter) {
      skillJobFilter = skillJobFilters(c.job, data.skillFilter).active.id;
      renderWorkspace();
      $('workspace-content').querySelector('[data-skill-filter][aria-pressed="true"]')?.focus({preventScroll:true});
    } else if (data.workspaceSlot) {
      workspaceSlot=data.workspaceSlot; gearBagMode='slot'; workspaceGearFilters=newGearFilters(); renderWorkspace();
      $('workspace-content').querySelector(`[data-workspace-slot="${workspaceSlot}"]`)?.focus({preventScroll:true});
    } else if ('workspaceUnequip' in data) issue({type:'gear-unequip',slot:workspaceSlot,ids:[c.id]},{quiet:true});
    else if (data.workspaceEquip) {
      const instance=state.inventory.gearItems.find(i=>i.uid===data.workspaceEquip);
      if(instance) issue({type:'gear-equip',slot:data.equipSlot || workspaceSlot,item:instance.itemId,uid:instance.uid,ids:[c.id]},{quiet:true});
    } else if (data.equipAny) {
      const instance=state.inventory.gearItems.find(i=>i.uid===data.equipAny);
      if(instance) issue({type:'gear-equip',slot:data.equipSlot,item:instance.itemId,uid:instance.uid,ids:[c.id]},{quiet:true});
    } else if (data.refineGear) {
      issue({type:'refine-gear',uid:data.refineGear,ids:[c.id]},{quiet:true});
    } else if ('workspaceShop' in data) {
      shopSlot = workspaceSlot === 'accessory2' ? 'accessory1' : workspaceSlot;
      shop();
    } else if (data.workspaceSocket || data.workspaceUnsocket !== undefined) {
      const instance=c.gear?.[workspaceSlot];
      if(instance){
        const cardOrder={type:'gear-card',uid:instance.uid,card:data.workspaceSocket || null,cardStars:Number(data.cardStars || 0),index:Number(data.workspaceUnsocket),ids:[c.id]};
        if(soloSaveV2)void commitCardChange(cardOrder);
        else issue(cardOrder,{quiet:true});
      }
    } else if (data.workspaceStat) {
      const key=data.workspaceStat;
      statDraft[key]=(statDraft[key] || 0) + Number(data.delta);
      if (statDraft[key] <= 0) delete statDraft[key];
      renderWorkspace();
      const control=$('workspace-content').querySelector(`[data-workspace-stat="${key}"][data-delta="${data.delta}"]`);
      if (control && !control.disabled) control.focus({preventScroll:true});
    } else if ('workspaceAutoAllocate' in data) {
      openStatAllocationReview(c);
    } else if ('workspaceResetStats' in data) {
      statDraft={}; renderWorkspace();
    } else if ('workspaceApplyStats' in data) {
      const points=statDraft;
      statDraft={};
      if (!issue({type:'allocate',ids:[c.id],points},{quiet:true})) { statDraft=points; renderWorkspace(); }
    } else if (data.build) {
      issue({type:'build',ids:[c.id],buildId:data.build},{quiet:true});
    } else if (data.workspaceJob) {
      pendingJob=data.workspaceJob; renderWorkspace();
    } else if ('workspacePromote' in data) {
      const job=pendingJob;
      pendingJob=null;
      issue({type:'promote',ids:[c.id],job});
    } else if (data.workspaceTrain) issue({type:'technique-train',skillId:data.workspaceTrain,ids:[c.id]},{quiet:true});
    else if (data.workspaceDetail) ({equipment,skills:()=>characterSkills(c),attributes,advance:()=>advanceJob(c.id),rename,builds:buildBook,spellbook,wardrobe:showWardrobe,'manual-hotbar':()=>c&&manualHotbar.openEditor(c)})[data.workspaceDetail]();
    return;
  }
  const fieldOrderButton = event.target.closest('[data-individual-order]');
  if (fieldOrderButton) {
    const order=fieldOrderButton.dataset.individualOrder;
    if (issue({type:'field-order',mapId:renderer.mapId,order},{quiet:true})) toast(order === 'solo' ? 'Solo farming started.' : 'Focusing the boss.');
    return;
  }
  const manage = event.target.closest('[data-workspace-unit]');
  if (manage) { closeModal(); setSelection(manage.dataset.workspaceUnit); setWorkspace(true); return; }
  const monitorView = event.target.closest('[data-monitor-view]');
  if (monitorView) { worldOverview(monitorView.dataset.monitorView); return; }
  const sheetPage = event.target.closest('[data-character-page]');
  if (sheetPage) { openCharacterPage(sheetPage.dataset.characterPage,sheetPage.dataset.id); return; }
  const regionButton = event.target.closest('[data-map-region]');
  if (regionButton) { toggleMapRegion(regionButton.dataset.mapRegion); return; }
  if (event.target.closest('[data-close-map-region]')) { closeMapRegion({ focus: true }); return; }
  const atlas = event.target.closest('[data-open-atlas]');
  if (atlas) { showAtlas(atlas.dataset.openAtlas === 'deployment'); return; }
  if (event.target.closest('[data-atlas-back]')) { deployment(deploymentDraft?.destination, deploymentDraft?.group); return; }
  const atlasMap = event.target.closest('[data-atlas-map]')?.dataset.atlasMap;
  if (atlasMap && Object.hasOwn(MAPS, atlasMap)) {
    if (atlasFromDeployment) deployment(atlasMap, deploymentDraft?.group);
    else { closeModal(); switchMap(atlasMap); }
    return;
  }
  const map = event.target.closest('[data-map]'); if (map) { switchMap(map.dataset.map); return; }
  const rosterRevive = event.target.closest('[data-roster-revive]');
  if (rosterRevive) {
    const unit=state.characters.find(c=>c.id===rosterRevive.dataset.rosterRevive);
    if(unit&&unit.hp<=0&&!MAPS[unit.mapId]?.towerInstance){
      const type=unit.mapId?'revive':'recover';
      if(issue({type,ids:[unit.id],individual:true},{quiet:true}))toast(unit.mapId?'Revived at the map entrance.':'Recovered at camp.');
    }
    return;
  }
  const restockPortrait=event.target.closest('[data-roster-restock]');
  if(restockPortrait){
    const c=state.characters.find(unit=>unit.id===restockPortrait.dataset.rosterRestock);
    if(!c?.mapId)return;
    setSelection(c.id);
    showRestockBasket(c);
    return;
  }
  const card = event.target.closest('[data-character]'); if (card) { setSelection(card.dataset.character, event.shiftKey || multiSelect); return; }
  if (event.target.closest('[data-goal-next]')) { takeGoalAction(); return; }
  const worldMap = event.target.closest('[data-world-map]'); if (worldMap) { closeModal(); switchMap(worldMap.dataset.worldMap); return; }
  const worldCharacter = event.target.closest('[data-world-character]'); if (worldCharacter) {
    const c = state.characters.find(v => v.id === worldCharacter.dataset.worldCharacter);
    if (c) { closeModal(); followRosterAdventurer(c); }
    return;
  }
  const partyDeploy = event.target.closest('[data-party-deploy]');
  if (partyDeploy) { deployment(renderer.mapId, partyDeploy.dataset.partyDeploy); return; }
  const partyAdd = event.target.closest('[data-party-add]');
  if (partyAdd) {
    const ids = selectedCharacters().filter(c => !c.partyId && !c.mapId).map(c => c.id);
    if (issue({ type: 'party-join', partyId: partyAdd.dataset.partyAdd, ids }, { quiet: true })) toast('Adventurers joined the party.');
    return;
  }
  const partyDisband = event.target.closest('[data-party-disband]');
  if (partyDisband) {
    const name = state.parties.find(p => p.id === partyDisband.dataset.partyDisband)?.name || 'Party';
    if (issue({ type: 'disband', partyId: partyDisband.dataset.partyDisband }, { quiet: true })) toast(`${name} disbanded.`);
    return;
  }
  const commandTabButton=event.target.closest('[data-command-tab]');
  if(event.target.closest('[data-close-party-tray]')){closePartyTray({restoreFocus:true});return;}
  if(commandTabButton){
    if(commandTab==='party')closePartyTray();
    else {closeAutoBattle();commandTab='party';renderCommandDeck();}
    return;
  }
  if (event.target.closest('[data-auto-cancel]')) { closeAutoBattle({focus:true}); return; }
  const stand = event.target.closest('[data-auto-standing]');
  if (stand) {
    stand.setAttribute('aria-pressed', String(stand.getAttribute('aria-pressed') !== 'true'));
    syncAutoBattleControls();
    return;
  }
  const autoApply = event.target.closest('[data-auto-apply]');
  if (autoApply) {
    const cmd = { type:'auto-battle', enabled:$('auto-enabled').checked,
      target:$('auto-popover').querySelector('input[name="auto-target"]:checked')?.value,
      radius:Number($('auto-range').value), wholeMap:$('auto-whole-map').checked,
      standing:$('auto-standing').getAttribute('aria-pressed') === 'true', skillsOnly:$('auto-skills-only').checked,
      resumeHeld:autoApply.dataset.resumeHeld === 'true' };
    if (issue(cmd, {quiet:true})) { closeAutoBattle({focus:true}); toast(!cmd.enabled ? 'Auto-battle targeting off.' : cmd.resumeHeld ? 'Auto-battle resumed.' : 'Auto-battle settings applied.'); }
    return;
  }
  if (event.target.closest('[data-auto-cancel]')) { closeAutoBattle({focus:true}); return; }
  const restock=event.target.closest('[data-open-restock]');
  if(restock){
    const type=restock.dataset.openRestock;
    const inOrders=modal.dataset.page==='orders-supplies';
    const c=inOrders?state.characters.find(unit=>unit.id===modal.querySelector('[data-orders-utility]')?.dataset.owner):bagActiveCharacter();
    const unified=type==='potions'||POTION_IDS.includes(type);
    if(!c||!unified&&!Object.hasOwn(SUPPLY_CATALOG,type))return;
    if(modal.open&&!restockBlockReason(c))
      restockReturn={item:type,button:restock,updated:false,orders:inOrders,owner:c.id};
    // Every restock entry point lands on the basket, which covers all five supply
    // families. A per-supply shortcut used to open a separate single-item sheet;
    // that surface is gone, so the basket opens with the tapped supply selected.
    showRestockBasket(c,null,'',false,type==='potions'?null:type);
    return;
  }
  if(event.target.closest('[data-provision-merchant]')) { merchantMode='buy'; merchantCounter='supplies'; shop(); return; }
  if(event.target.closest('[data-provision-travel]')) { bagStation='travel'; bag(); return; }
  const supplyChoice=event.target.closest('[data-select-travel-supply]');
  if(supplyChoice){ selectedTravelSupply=supplyChoice.dataset.selectTravelSupply; bag(); modal.querySelector(`[data-select-travel-supply="${selectedTravelSupply}"]`)?.focus(); return; }
  const autoSupply=event.target.closest('[data-auto-supply]');
  if(autoSupply){
    const item=autoSupply.dataset.autoSupply, c=bagActiveCharacter();
    if(issue({type:'auto-supply',ids:[c.id],item,enabled:autoSupply.getAttribute('aria-pressed')!=='true'},{quiet:true})){bag();modal.querySelector(`[data-auto-supply="${item}"]`)?.focus();}
    return;
  }
  const buySupply=event.target.closest('[data-provision-shop]');
  const transferSupply=event.target.closest('[data-provision-transfer]');
  const useSupply=event.target.closest('[data-provision-use]');
  if(buySupply||transferSupply||useSupply){
    const button=buySupply||transferSupply||useSupply, row=button.closest('[data-provision-row]');
    const quantity=Number(row?.querySelector('[data-provision-qty]')?.value);
    const item=buySupply?.dataset.provisionShop||transferSupply?.dataset.provisionItem||useSupply?.dataset.provisionUse;
    const ids=[bagActiveCharacter()?.id], type=buySupply?'supply-buy':transferSupply?'supply-transfer':'supply-use';
    const scroll=$('modal-body').scrollTop;
    const ok=issue({type,item,ids,quantity:transferSupply?.dataset.provisionTransfer==='return'?-quantity:quantity},{quiet:true});
    if(!ok)return;
    if(buySupply)shop();else bag();
    $('modal-body').scrollTop=scroll;
    const target=buySupply?`[data-provision-shop="${item}"]`:useSupply?`[data-provision-use="${item}"]`:`[data-provision-item="${item}"][data-provision-transfer="${transferSupply.dataset.provisionTransfer}"]`;
    modal.querySelector(target)?.focus({preventScroll:true});
    toast(buySupply?'Added to shared stock.':transferSupply?'Travel supplies updated.':'Field boost activated.');
    return;
  }
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (action) {
    if (action === 'deploy') deployment();
    else if (action === 'merchant') shop();
    else if (action === 'open-tavern' && canEnterTavern() && ready && state) {
      const trigger=event.target.closest('button');
      import('./tavern.js').then(({createTavern})=>{
        if(!ready||!state||!canEnterTavern())return;
        tavern??=createTavern($('tavern-map'),()=>state?.characters,{
          onWardrobe:showWardrobe,getResting:()=>state.tavern?.guests??[],
          getManage:()=>({canManage:tavernReady(),
            active:state.characters.map(c=>({id:c.id,name:c.name,job:c.job,level:c.level,
              canRest:!c.mapId&&c.hp>0&&c.status!=='down',
              restReason:c.hp<=0||c.status==='down'?'Revive this adventurer first.':'Return this adventurer to camp first.'})),
            guests:(state.tavern?.guests??[]).map(c=>({id:c.id,name:c.name,job:c.job,level:c.level,
              dismissReason:starterDismissBlock(state,c.id)})),
            activeCount:state.characters.length,rosterMax:rosterLimit(state)}),
          onStore:id=>issue({type:'tavern-store',id}),onRecall:id=>issue({type:'tavern-recall',id}),
          onDismiss:id=>issue({type:'tavern-dismiss',id}),onHire:()=>recruit(),
        });
        manualHotbar.cancel();closeAutoBattle();setWorkspace(false);
        pointer=null;minimapGesture=null;previewPointer=null;hovered=null;orderMode=null;
        closeMapRegion();tavern.show(trigger);
      }).catch(()=>toast('The Tavern could not open. Try again.'));
    }
    else if (action === 'party-new') partyCreate();
    else if (action === 'sheet') { commandTab = 'orders'; renderCommandDeck(); setWorkspace(true); }
    else if (action === 'job-notice') {
      const next = state.characters.find(eligibleForJobNotice);
      if (next) advanceJob(next.id);
    }
    else if (action === 'advance') advanceJob();
    else if (action === 'revive') {
      const ids = selectedCharacters().filter(c => c.mapId && c.hp <= 0).map(c => c.id);
      if (!ids.length) return toast('Select a fallen adventurer to revive.');
      if (issue({ type: 'revive', ids }, { quiet: true })) toast('Revived at the map entrance.');
    }
    else if (action === 'recover') {
      const ids = selectedCharacters().filter(c => !c.mapId).map(c => c.id);
      if (!ids.length) return toast('Select adventurers at camp to recover.');
      if (issue({ type: 'recover', ids }, { quiet: true })) toast('Recovered at camp.');
    }
    else if (action === 'auto') autoBattleDialog();
    else if (action === 'auto-skills') { const c = selectedCharacters()[0]; if (c && selected.size === 1) characterSkills(c); }
    else if (action === 'orders-supplies' && selected.size === 1) showOrdersSupplies(selectedCharacters()[0]);
    else if (action === 'spellbook') spellbook(); else if (action === 'builds') buildBook(); else if (action === 'attributes') attributes(); else if (action === 'equipment') equipment(); else if (action === 'rename') rename(); else if (action === 'leader') issue({ type: 'leader' });
    else if (action === 'move' || action === 'rally') {
      if (action === 'rally' && MAPS[renderer.mapId].boss) return toast('Choose a farming field to mark a hunting area.');
      $('toast').hidden = true;
      orderMode = orderMode === action ? null : action;
      if (action === 'rally' && orderMode) { commandTab = 'orders'; renderCommandDeck(); }
      renderUI();
    }
    else issue({ type: action });
  }
  const refine = event.target.closest('[data-refine]');
  if (refine) {
    const wearer=bagActiveCharacter();
    if(!refine.disabled&&wearer?.id===refine.dataset.relicWearer&&issue({type:'refine',rank:Number(refine.dataset.refine),ids:[wearer.id]},{quiet:true})){
      bag();
      const detail=modal.querySelector('.relic-refinement');
      if(detail){detail.open=true;detail.querySelector('summary')?.focus({preventScroll:true});}
    }
    return;
  }
  const socket = event.target.closest('[data-socket]');
  if (socket && issue({ type: 'socket', card: socket.dataset.socket || null, cardStars:Number(socket.dataset.cardStars || 0) }, { quiet: true })) equipment();
  const attune = event.target.closest('[data-attune]');
  if (attune && issue({ type:'attune',element:attune.dataset.attune },{quiet:true})) spellbook();
  const build = event.target.closest('[data-build]');
  if (build) {
    const c = selectedCharacters()[0];
    if (!c) return;
    if (build.classList.contains('build-card')) {
      const preset = buildsFor(c.job).find(b => b.id === build.dataset.build);
      if (preset) {
        const blocked=fieldLoadoutError(c,{betweenCasts:true});
        if(blocked){toast(blocked);return;}
        const selection=trainingSelectionForCard(c.job,preset);
        if(!selection)return;
        if(selection.skillTrainingPreset){
          if(!issue({type:'skill-training-preset',ids:[c.id],presetId:selection.skillTrainingPreset},{quiet:true}))return;
        }else if((c.buildId!==selection.buildId||c.skillTrainingPreset)&&
          !issue({type:'build',ids:[c.id],buildId:selection.buildId},{quiet:true}))return;
        const loadout=learnedBuildPreset(c,preset);
        if (loadout.active.length||loadout.buffs.length) {
          issue({type:'skill-preset',ids:[c.id],skills:loadout.active},{quiet:true});
          if(!loadout.preserveBuffs){
            issue({type:'skill-buff-preset',ids:[c.id],buffs:loadout.buffs},{quiet:true});
            if(loadout.buffs.length)issue({type:'skill-buff-toggle',ids:[c.id],value:true},{quiet:true});
          }
        } else {
          toast(`${preset.name} selected. Use Auto Skill Allocation to train its skills.`);
        }
        if (modal.open && modal.dataset.page === 'skills') characterSkills(c); else renderWorkspace();
      }
      return;
    }
    if (issue({ type: 'build', ids: [c.id], buildId: build.dataset.build }, { quiet: true })) buildBook();
    return;
  }

  const ownedCardsLink=event.target.closest('[data-hud-owned-cards]');
  if(ownedCardsLink){bagStation='cards';bag();return;}
  if(event.target.closest('[data-hud-rules]')){codexMode='caps';collectionBook(true);return;}
  if(event.target.closest('[data-codex-achievements]')){codexMode='discover';codexSection='trophies';collectionBook(true);return;}
  const codexModeBtn = event.target.closest('[data-codex-mode]');
  if (codexModeBtn) {
    codexMode = codexModeBtn.dataset.codexMode;
    collectionBook(true);
    modal.querySelector('[data-codex-mode][aria-pressed="true"]')?.focus({preventScroll:true});
    return;
  }
  const albumTabBtn = event.target.closest('[data-album-tab]');
  if (albumTabBtn && codexMode==='album') {
    cardAlbumTab=albumTabBtn.dataset.albumTab; collectionBook(true);
    modal.querySelector('[data-album-tab][aria-pressed="true"]')?.focus({preventScroll:true});
    return;
  }
  const albumAction = event.target.closest('[data-album-action]');
  if (albumAction && codexMode==='album') {
    const {albumAction:type,card,deck,party}=albumAction.dataset, line=albumAction.closest('[data-album-line]');
    const stars=Number(line?.querySelector('[data-album-rank]')?.value ?? -1);
    const partyId=party || line?.querySelector('[data-album-party]')?.value;
    const scroll=modal.scrollTop, bodyScroll=$('modal-body').scrollTop;
    void commitCardChange({type:'album-'+type,card,deckId:deck||null,stars,partyId}).then(ok=>{
      if(!ok||!modal.open||!['book','cards'].includes(currentHubTab)||codexMode!=='album')return;
      collectionBook(true);
      modal.querySelector('[data-album-heading]')?.focus({preventScroll:true});
      modal.scrollTop=scroll; $('modal-body').scrollTop=bodyScroll;
    });
    return;
  }
  const codexTabBtn = event.target.closest('[data-codex-tab]');
  if (codexTabBtn) { codexSection = codexTabBtn.dataset.codexTab; collectionBook(true); return; }
  const field = event.target.closest('[data-guide-map]');
  if (field) { closeModal(); switchMap(field.dataset.guideMap); }
  const bounty = event.target.closest('[data-bounty]');
  if (bounty && issue({type:'bounty-' + bounty.dataset.bounty,id:bounty.dataset.id},{quiet:true})) bountyBoard();
  const backInspector=event.target.closest('[data-inspect-back]');
  if(backInspector){
    const layout=backInspector.closest('[data-inspection-layout]');
    if(layout){
      delete layout.dataset.inspecting;
      $('modal-body').scrollTop=Number($('modal-body').dataset.inspectScroll)||0;
      layout.querySelector('.redesign-browser :is([data-rack-inspect],[data-bag-inspect])[aria-pressed="true"]')?.focus({preventScroll:true});
    }
    return;
  }
  const shopCounter=event.target.closest('[data-merchant-counter]');
  if(shopCounter){
    merchantCounter=shopCounter.dataset.merchantCounter==='supplies'?'supplies':'equipment';
    shop();
    modal.querySelector('[data-merchant-counter][aria-pressed="true"]')?.focus({preventScroll:true});
    animateHubSection($('modal-body'),{stationary:true});return;
  }
  const rackInspect=event.target.closest('[data-rack-inspect]');
  if (rackInspect) { rackItem=rackInspect.dataset.rackInspect; revealStationPreview('rack-item-preview',shopRackPreview(rackItem),rackInspect,'[data-rack-inspect]'); return; }
  const bagInspect=event.target.closest('[data-bag-inspect]');
  if (bagInspect) { if(bagInspectUid!==bagInspect.dataset.bagInspect)bagRecipientId=''; bagInspectUid=bagInspect.dataset.bagInspect; revealStationPreview('bag-item-preview',bagItemPreview(bagActiveCharacter(),bagInspectUid),bagInspect,'[data-bag-inspect]'); return; }
  const forgePick=event.target.closest('[data-forge-pick]');
  if(forgePick){
    if(bagStation!=='refining'||performance.now()<forgeLockUntil)return;
    if(bagInspectUid!==forgePick.dataset.forgePick){bagInspectUid=forgePick.dataset.forgePick;forgeResult=null;bag();}
    modal.querySelector('[data-forge-pick][aria-pressed="true"]')?.focus({preventScroll:true});return;
  }
  const pageControl=event.target.closest('[data-station-page]');
  if (pageControl) {
    const page=Number(pageControl.dataset.page);
    if (!Number.isInteger(page) || page<0) return;
    if (pageControl.dataset.stationPage==='trade') { tradePage=page; tradeConfirmUid=''; html('trade-in-results',tradeInResults()); }
    if (pageControl.dataset.stationPage==='forge') { forgePickerPage=page; html('forge-picker-results',forgePickerResults(bagActiveCharacter())); $('forge-picker-query')?.focus({preventScroll:true}); }
    if (pageControl.dataset.stationPage==='bag') { bagPage=page; bag(); }
    return;
  }
  const cardUpgrade=event.target.closest('[data-card-upgrade]');
  if (cardUpgrade) {
    if (!modal.open || bagStation !== 'cards' || cardUpgrade.disabled || !cardUpgrade.closest('details')?.open) return;
    const card = cardUpgrade.dataset.cardUpgrade, stars = Number(cardUpgrade.dataset.cardStars);
    const previous = $('modal-body')?.scrollTop;
    void commitCardChange({type:'card-upgrade',card,stars,confirm:true}).then(ok=>{
      if(!ok)return;
      if(modal.open&&bagStation==='cards') {
        bag();
        const scroller=$('modal-body');
        if(scroller&&previous!==undefined)scroller.scrollTop=previous;
      }
      toast(`Upgraded ${CARDS[card].name} to ${cardStarLabel(stars + 1)}.`);
    });
    return;
  }
  const bagMode=event.target.closest('[data-bag-station]');
  if (bagMode && ['equipment','refining','travel','cards'].includes(bagMode.dataset.bagStation)) {
    bagStation=bagMode.dataset.bagStation; bagPage=0; forgePickerPage=0; forgeQuery=''; forgeResult=null;
    if(bagStation!=='refining') stopForgeCue();
    bag();
    modal.querySelector('[data-bag-station][aria-pressed="true"]')?.focus({preventScroll:true});
    animateHubSection($('modal-body'),{stationary:true}); return;
  }
  const shopFitButton = event.target.closest('[data-shop-fit-filter]');
  if (shopFitButton) { shopFitOnly = !shopFitOnly; shop(); modal.querySelector('[data-shop-fit-filter]')?.focus({preventScroll:true}); return; }
  const shopSlotButton = event.target.closest('[data-shop-slot]');
  if (shopSlotButton) { shopSlot = shopSlotButton.dataset.shopSlot; shop(); }
  if(event.target.closest('[data-tower-reconnect]')&&towerPilotLive){void ownerTowerPilotAction('reconnect');return;}
  if(event.target.closest('[data-tower-ready]')&&towerPilotLive){void ownerTowerPilotAction('ready');return;}
  if(event.target.closest('[data-tower-next]')&&towerPilotLive){void ownerTowerPilotAction('next');return;}
  if(event.target.closest('[data-tower-exit]')&&towerPilotLive){void ownerTowerPilotAction('leave');return;}
  if(event.target.closest('[data-tower-ready]')&&towerLive){if(towerLive.stairWalk)return;readyTowerFight(towerLive.fight);renderTowerControls();return;}
  if(event.target.closest('[data-tower-next]')&&towerLive){
    const session=towerLive;
    if(session.stairWalk||session.fight.run.phase!=='cleared')return;
    const crew=()=>state.characters.filter(c=>session.fight.run.party.includes(c.id));
    void startTowerWalk(session,crew(),session.fight.run.encounter.hall,'ascent').then(()=>{
      if(towerLive!==session)return;
      advanceLiveTowerFloor(session);
      if(session.fight.run.phase!=='complete'){
        loadTowerSprites(session.fight);switchMap(session.fight.mapId);
        void startTowerWalk(session,crew(),session.fight.run.encounter.hall,'entry');
      }
      renderTowerControls();persist();
    });
    return;
  }
  if(event.target.closest('[data-tower-fullscreen]')&&(towerLive||towerPilotLive)){void toggleTowerFullscreen();return;}
  if(event.target.closest('[data-tower-exit]')&&towerLive){finishLiveTower();return;}
  if(event.target.closest('[data-tower-practice]')){if(ready&&state)void openTowerEntry();return;}
  if(event.target.closest('[data-tower-launch]')){launchTowerPractice();return;}
  const guildLogo = event.target.closest('[data-guild-logo]');
  if (guildLogo && issue({ type: 'guild-logo', logo: guildLogo.dataset.guildLogo || null }, { quiet: true })) { guildPanel(); return; }
  if (event.target.closest('[data-guild-quest-claim]') && issue({ type: 'guild-quest-claim' }, { quiet: true })) { toast('Expedition reward claimed.'); guildPanel({expeditions:currentHubTab==='expeditions'}); return; }
  const eggHatch = event.target.closest('[data-egg-hatch]');
  if (eggHatch && issue({ type: 'egg-hatch', grade: eggHatch.dataset.eggHatch }, { quiet: true })) { toast('An egg hatched.'); petsModal({restoreFocus:true}); return; }
  const petEquip = event.target.closest('[data-pet-equip]');
  if (petEquip) {
    const owner = $('pet-owner')?.value;
    if (owner && issue({ type: 'pet-equip', id: owner, uid: petEquip.dataset.petEquip }, { quiet: true })) { toast('Pet equipped.'); petsModal({restoreFocus:true}); }
    return;
  }
  const petUnequip = event.target.closest('[data-pet-unequip]');
  if (petUnequip && issue({ type: 'pet-unequip', id: petUnequip.dataset.petUnequip }, { quiet: true })) { petsModal({restoreFocus:true}); return; }
  const petMerge = event.target.closest('[data-pet-merge]');
  if (petMerge && issue({ type: 'pet-merge', grade: petMerge.dataset.petMerge }, { quiet: true })) { toast('Pets merged.'); petsModal({restoreFocus:true}); return; }
  const merchantSection = event.target.closest('[data-merchant-mode]');
  if (merchantSection) {
    merchantMode = merchantSection.dataset.merchantMode === 'sell' ? 'sell' : 'buy';
    autoSaleDraft=null;autoSaleReview=null;materialAutoDraft=null;materialAutoReview=null;
    tradeConfirmUid = ''; resetBulkSale(); shop();
    modal.querySelector('[data-merchant-mode][aria-pressed="true"]')?.focus({preventScroll:true}); return;
  }
  const materialAction=event.target.closest('[data-material-auto]');
  if(materialAction&&currentHubTab==='merchant'&&merchantMode==='sell') {
    let focus='edit';
    switch(materialAction.dataset.materialAuto){
      case 'edit': {
        const current=state.inventory.materialAutoSale;
        materialAutoDraft={ids:new Set(current?.entries.map(([id])=>id)??[]),keep:current?.entries[0]?.[2]??AUTO_MATERIAL_DEFAULT_KEEP};
        materialAutoReview=null;focus='review';break;
      }
      case 'cancel':materialAutoDraft=null;materialAutoReview=null;break;
      case 'back':materialAutoReview=null;focus='review';break;
      case 'review': {
        const field=modal.querySelector('[data-material-keep]');
        const keep=field?.valueAsNumber;
        if(!materialAutoDraft?.ids.size){toast('Choose at least one material.');return;}
        if(!Number.isInteger(keep)||keep<0||keep>AUTO_MATERIAL_MAX_KEEP){toast('Enter a valid keep amount.'); field?.focus();return;}
        materialAutoDraft.keep=keep;
        materialAutoReview={rule:{entries:AUTO_MATERIAL_IDS.filter(id=>materialAutoDraft.ids.has(id)&&autoMaterialUnitPrice(id)).map(id=>[id,autoMaterialUnitPrice(id),keep])}};
        focus='back';break;
      }
      case 'off':materialAutoReview={rule:null};focus='back';break;
      case 'confirm': {
        if(!materialAutoReview)return;
        const {rule}=materialAutoReview;
        materialAutoReview=null;
        if(issue({type:'material-auto-sell',rule},{quiet:true})){materialAutoDraft=null;toast(rule?'Material auto-sell is on for new drops.':'Material auto-sell is off.');}
        else focus='review';
        break;
      }
      default:return;
    }
    shop(); modal.querySelector('[data-material-auto="'+focus+'"]')?.focus({preventScroll:true});return;
  }
  const saleAction=event.target.closest('[data-gear-auto]');
  if (saleAction&&currentHubTab==='merchant'&&merchantMode==='sell') {
    let focus='edit';
    switch (saleAction.dataset.gearAuto) {
      case 'edit': {
        const current=state.inventory.autoSale;
        autoSaleDraft={ids:new Set(current?.entries.map(([id])=>id)??[]),query:'',slot:''};
        autoSaleReview=null; focus='review'; break;
      }
      case 'select-shown':
      case 'clear-shown': {
        if(!autoSaleDraft||autoSaleReview)return;
        for(const id of visibleAutoSaleIds()) {
          if(saleAction.dataset.gearAuto==='select-shown')autoSaleDraft.ids.add(id);
          else autoSaleDraft.ids.delete(id);
        }
        html('auto-sale-matches',autoSaleChoices());
        modal.querySelector('[data-gear-auto="select-shown"]')?.focus({preventScroll:true});
        return;
      }
      case 'cancel': autoSaleDraft=null;autoSaleReview=null;break;
      case 'back': autoSaleReview=null;focus='review';break;
      case 'review': {
        if(!autoSaleDraft?.ids.size){toast('Choose at least one equipment name.');return;}
        const entries=AUTO_SALE_IDS.filter(id=>autoSaleDraft.ids.has(id)&&isAutoSaleItem(id)).map(id=>[id,sellPrice(id)]);
        autoSaleReview={rule:{entries,maxAffixes:0}};focus='back';break;
      }
      case 'off': autoSaleReview={rule:null};focus='back';break;
      case 'confirm': {
        if(!autoSaleReview)return;
        const {rule}=autoSaleReview;
        autoSaleReview=null;
        if(issue({type:'gear-auto-sell',rule},{quiet:true})){autoSaleDraft=null;toast(rule?'Auto-sell enabled for new matching drops.':'Auto-sell is off.');}
        else focus='review';
        break;
      }
      default: return;
    }
    shop();modal.querySelector('[data-gear-auto="'+focus+'"]')?.focus({preventScroll:true});return;
  }
  const tradeMode = event.target.closest('[data-trade-mode]');
  if (tradeMode) {
    tradeBulk = tradeMode.dataset.tradeMode === 'bulk';
    tradeConfirmUid = ''; tradePage = 0; resetBulkSale(); shop();
    modal.querySelector('[data-trade-mode][aria-pressed="true"]')?.focus({preventScroll:true}); return;
  }
  const tradeBulkAction = event.target.closest('[data-trade-bulk]');
  if (tradeBulkAction && tradeBulk) {
    let focus = 'review';
    switch (tradeBulkAction.dataset.tradeBulk) {
      case 'all': {
        if (tradeReview) return;
        const {filtered,protection} = tradeInMatches();
        for (const item of filtered) if (!protection.get(item.uid)) tradeSelection.add(item.uid);
        break;
      }
      case 'clear': resetBulkSale(); focus = 'all'; break;
      case 'review': {
        const uids = [...tradeSelection], quote = quoteBulkGearSale(state,uids,sellPrice);
        if (tradeReview || quote.error) return;
        tradeReview = {uids, total:quote.total}; focus = 'cancel';
        break;
      }
      case 'cancel': tradeReview = null; break;
      case 'confirm': {
        if (!tradeReview) return;
        const {uids,total} = tradeReview;
        tradeReview = null;
        if (issue({type:'gear-sell-bulk',uids,expectedZeny:total},{quiet:true})) {
          resetBulkSale(); shop(); $('trade-in-query')?.focus({preventScroll:true});
          toast(`Sold ${number(uids.length)} items for ${number(total)} Zeny.`); return;
        }
        break;
      }
    }
    html('trade-in-results',tradeInResults());
    modal.querySelector(`[data-trade-bulk="${focus}"]:not(:disabled)`)?.focus({preventScroll:true}); return;
  }
  const tradeLock = event.target.closest('[data-trade-lock]');
  if (tradeLock) {
    const uid = tradeLock.dataset.tradeLock;
    const item = state.inventory.gearItems.find(v => v.uid === uid);
    if (item && issue({type:'gear-sale-lock',uid,locked:!gearSaleLocked(item)},{quiet:true})) {
      tradeSelection.delete(uid); tradeReview = null; tradeConfirmUid = '';
      html('trade-in-results',tradeInResults());
      modal.querySelector('[data-trade-lock]')?.focus({preventScroll:true});
    }
    return;
  }
  const tradeInspect = event.target.closest('[data-trade-inspect]');
  if (tradeInspect) {
    tradeUid = tradeInspect.dataset.tradeInspect; tradeConfirmUid = '';
    const item = state.inventory.gearItems.find(instance => instance.uid === tradeUid);
    revealStationPreview('trade-in-preview', tradeInPreview(item), tradeInspect, '[data-trade-inspect]'); return;
  }
  if (event.target.closest('[data-trade-cancel]')) {
    tradeConfirmUid = '';
    html('trade-in-preview', tradeInPreview(state.inventory.gearItems.find(instance => instance.uid === tradeUid)));
    $('trade-in-preview')?.querySelector('[data-gear-sell]')?.focus(); return;
  }
  const gearSell = event.target.closest('[data-gear-sell]');
  if (gearSell) {
    const uid = gearSell.dataset.gearSell, item = state.inventory.gearItems.find(instance => instance.uid === uid);
    if (!item || uid !== tradeUid) return;
    const confirmed = uid === tradeConfirmUid && gearSell.dataset.tradeConfirm === 'true';
    if (gearSaleNeedsConfirmation(item) && !confirmed) {
      tradeConfirmUid = uid;
      html('trade-in-preview', tradeInPreview(item));
      $('trade-in-preview')?.querySelector('[data-trade-cancel]')?.focus(); return;
    }
    const payout = sellPrice(item.itemId), name = gearInstanceTitle(item);
    if (issue({type:'gear-sell', uid, confirmLoss:confirmed}, {quiet:true})) {
      tradeUid = ''; tradeConfirmUid = ''; shop();
      $('trade-in-query')?.focus({preventScroll:true}); toast(`Sold ${name} for ${number(payout)} Zeny.`);
    }
    return;
  }
  const achievementClaim = event.target.closest('[data-achievement-claim]');
  if (achievementClaim && issue({ type: 'achievement-claim', id: achievementClaim.dataset.achievementClaim }, { quiet: true })) { toast('Achievement reward claimed.'); collectionBook(true); return; }
  const shopBuy = event.target.closest('[data-shop-buy]');
  if (shopBuy) {
    const key = shopBuy.dataset.shopBuy;
    if (issue({ type: 'gear-buy', item: key })) { const scroll=$('modal-body').scrollTop;shop();const layout=modal.querySelector('[data-inspection-layout]');if(layout)layout.dataset.inspecting='true';$('modal-body').scrollTop=scroll;modal.querySelector('[data-shop-buy]')?.focus({preventScroll:true});toast(`${GEAR_ITEMS[key].name} added to shared storage.`); }
  }
  const minibossExchange = event.target.closest('[data-miniboss-exchange]');
  if (minibossExchange && issue({type:'miniboss-exchange', mapId:minibossExchange.dataset.minibossExchange, item:minibossExchange.dataset.item}, {quiet:true})) { storage(currentHubTab==='rewards'?'rewards':'forge'); toast('Miniboss tokens exchanged.'); return; }
  const forge = event.target.closest('[data-forge]');
  if (forge && issue({ type: 'forge', item: forge.dataset.forge }, { quiet: true })) { storage(); toast('Forged equipment added to shared storage.'); }
  if(event.target.closest('[data-sheet-refine]')){openCharacterRefinement(selectedCharacters()[0]);return;}
  const loadoutSlot=event.target.closest('[data-sheet-gear-slot]');
  if(loadoutSlot){
    workspacePage='gear';workspaceSlot=loadoutSlot.dataset.sheetGearSlot;gearBagMode='slot';workspaceGearFilters=newGearFilters();
    closeModal();setWorkspace(true);$('workspace-content').scrollTop=0;return;
  }
  const gearUnequip=event.target.closest('[data-gear-unequip]');if(gearUnequip&&issue({type:'gear-unequip',slot:gearUnequip.dataset.gearUnequip},{quiet:true}))equipment();
  const enchantButton=event.target.closest('[data-forge-enchant-action]');
  if(enchantButton){
    startForgeAction(enchantButton);
    return;
  }
  const forgeButton=event.target.closest('[data-refine-at-forge]');
  if(forgeButton){
    const c=bagActiveCharacter(),uid=forgeButton.dataset.refineAtForge;
    if(!ready||forgeButton.disabled||bagStation!=='refining'||!c||c.mapId||c.status==='down'||performance.now()<forgeLockUntil)return;
    const find=()=> (state.inventory.gearItems||[]).find(it=>it.uid===uid)||Object.values(c.gear||{}).find(it=>it?.uid===uid);
    const before=find();if(!before)return;
    const initial=before.refine,name=GEAR_ITEMS[before.itemId].name;
    if(!issue({type:'refine-gear',ids:[c.id],uid},{quiet:true}))return;
    forgeResult={...refinementResult(name,initial,find()?.refine),icon:gearIconPath(GEAR_ITEMS[before.itemId])};
    void playForgeCue(forgeResult.outcome);
    const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?0:750;
    forgeLockUntil=performance.now()+delay;
    bag();
    (modal.querySelector('[data-refine-at-forge]:not(:disabled)')||modal.querySelector('[data-forge-pick][aria-pressed="true"]')||$('forge-picker-query'))?.focus({preventScroll:true});
    if(delay)setTimeout(()=>{
      if(!modal.open||!['bag','refine','enchant'].includes(currentHubTab)||bagStation!=='refining'||performance.now()<forgeLockUntil)return;
      const button=modal.querySelector('[data-refine-at-forge]');
      const wearer=bagActiveCharacter(),item=button&&bagInspectedItem(wearer,button.dataset.refineAtForge);
      const def=item&&GEAR_ITEMS[item.itemId],cost=def&&refineCost(def,item.refine);
      if(button&&wearer&&!wearer.mapId&&wearer.status!=='down'&&cost&&state.inventory.zeny>=cost.zeny&&(state.inventory.items[cost.material]||0)>=cost.amount)button.disabled=false;
    },delay+30);
    return;
  }
  const refineConvert = event.target.closest('[data-refine-convert]');
  if (refineConvert) {
    const recipe=refineConvert.closest('[data-ore-recipe]');
    if(!recipe||refineConvert.disabled)return;
    const trader=findOreExchanger(state.characters,bagActiveCharacter());
    const {oreRecipe:from,oreTo:to}=recipe.dataset;
    const all=refineConvert.hasAttribute('data-ore-all');
    const quantity=all?oreExchangeMax(state.inventory,trader,from,to):Number(recipe.querySelector('[data-ore-quantity]').value);
    if(all&&quantity!==Number(refineConvert.dataset.oreAllQuote)){
      bag();
      modal.querySelector(`[data-ore-recipe="${from}"] [data-ore-all]:not(:disabled)`)?.focus({preventScroll:true});
      toast('Stock changed. Review the updated exchange total.');return;
    }
    const blocked=oreExchangeBlock(state.inventory,trader,from,to,quantity);
    if(blocked){toast(blocked);return;}
    if(issue({type:'refine-convert',ids:[trader.id],from,to,quantity},{quiet:true})){
      const scroll=$('modal-body').scrollTop;
      bag();
      $('modal-body').scrollTop=scroll;
      const next=modal.querySelector(`[data-ore-recipe="${from}"] [data-ore-quantity]:not(:disabled)`);
      (next||$('modal-close'))?.focus({preventScroll:true});
      toast(`Exchanged for ${number(quantity)} ${ITEMS[to].name}.`);
    }
    return;
  }
  const equip = event.target.closest('[data-equip]'); if (equip && issue({ type: 'equip', item: equip.dataset.equip, card: equip.dataset.card || null, cardStars:Number(equip.dataset.cardStars || 0), rank:Number(equip.dataset.rank) })) equipment();
  const bagChar = event.target.closest('[data-bag-char]');
  if (bagChar) { forgeResult=null; forgePickerPage=0; forgeQuery=''; setSelection(bagChar.dataset.bagChar); bagPage=0; bagInspectUid=''; bag(); return; }
  const bagFilterBtn = event.target.closest('[data-bag-slot-filter]');
  if (bagFilterBtn) { bagSlotFilter = bagFilterBtn.dataset.bagSlotFilter; bagPage=0; bag(); return; }
  const bagEquipBtn = event.target.closest('[data-bag-equip-uid]');
  if(bagEquipBtn){
    const instance=(state.inventory.gearItems||[]).find(i=>i.uid===bagEquipBtn.dataset.bagEquipUid);
    const recipient=state.characters.find(c=>c.id===bagRecipientId);
    if(!instance || bagEquipEligibility(recipient,instance))return;
    const item=GEAR_ITEMS[instance.itemId], offhand=bagEquipBtn.dataset.bagEquipSlot===OFFHAND_DAGGER_SLOT;
    if(offhand&&!canPairDagger(recipient,item))return;
    const slot=offhand?OFFHAND_DAGGER_SLOT:preferredSlotForCharacter(recipient,item);
    if(issue({type:'gear-equip',ids:[recipient.id],slot,item:instance.itemId,uid:instance.uid},{quiet:true})){
      bagRecipientId='';bag();
      toast(`Equipped ${gearInstanceTitle(instance)} on ${recipient.name}.`);
    }
    return;
  }
  if (event.target.closest('[data-bag-equipment]')) {
    if (selectedCharacters().length !== 1 && state.characters[0]) setSelection(state.characters[0].id);
    equipment(); return;
  }

  const tourAction = event.target.closest('[data-tour-action]')?.dataset.tourAction;
  if (tourAction && modal.contains(event.target) && !modal.classList.contains('is-closing')) {
    if (tourAction==='open' && currentHubTab==='help') showFirstRunGuide();
    else if (modal.dataset.page === 'first-run-guide') {
      if (tourAction==='skip' || tourAction==='done') closeModal();
      else showFirstRunGuide(nextFirstRunGuideStep(firstRunGuideStep, tourAction));
    }
    return;
  }
  const modalAction = event.target.closest('[data-modal-action]')?.dataset.modalAction;
  if(['auto-skill-cancel','auto-skill-apply','auto-skill-enable'].includes(modalAction)){
    const shown=autoSkillReview;autoSkillReview=null;
    if(!shown||modal.dataset.page!=='auto-skill-review')return;
    const c=selectedCharacters().length===1?selectedCharacters()[0]:null;
    if(modalAction!=='auto-skill-cancel'){
      if(!c||c.id!==shown.id||autoSkillPlan(c)?.key!==shown.key){closeModal();toast('Skills, build or points changed. Review a new plan.');return;}
      const enable=modalAction==='auto-skill-enable';
      if(!issue({type:enable?'skill-auto-enable':'skill-auto-apply',ids:[c.id],expected:shown.key},{quiet:true}))return;
      toast(enable?'Automatic build training enabled.':'Skill allocation applied.');
    }
    if(c&&c.id===shown.id&&shown.source==='sheet')characterSkills(c);
    else {closeModal();renderWorkspace();}
    return;
  }
  if (modalAction === 'stat-review-cancel') {
    const shown=statReview;
    statReview=null;
    if(shown?.source==='sheet'&&selectedCharacters()[0]?.id===shown.id)attributes(shown.draft);
    else closeModal();
    return;
  }
  if (modalAction === 'stat-review-confirm') {
    const shown = statReview;
    statReview = null; // consume before issuing anything, including a second click
    const button = event.target.closest('button');
    if (button) button.disabled = true;
    const c = selectedCharacters()[0];
    const fromSheet=shown?.source==='sheet';
    const current = selected.size===1 && c?.id===shown?.id &&
      (fromSheet||workspaceOpen&&workspacePage==='stats')
      ? statAllocationReview(c,fromSheet?shown.draft:statDraft) : null;
    if (modal.dataset.page !== 'stat-review' || !shown || current?.key !== shown.key) {
      error('The adventurer’s stats, build, or available points changed. Close this and review again.');
      return;
    }
    const previous = statDraft;
    if(!fromSheet)statDraft = {};
    if (issue({type:'allocate',ids:[c.id],points:shown.points},{quiet:true,close:!fromSheet})) {
      if(fromSheet)attributes();
      toast(`Spent ${shown.cost} status points on the ${shown.buildName || 'selected'} build.`);
    } else {
      if(!fromSheet){statDraft = previous;renderWorkspace();}
      if (!$('modal-error')?.textContent) error('Could not allocate points. Close this and try again.');
    }
    return;
  }
  if (modalAction === 'auto-gear-cancel') { closeModal(); return; }
  if (modalAction === 'auto-gear-confirm') {
    const review=autoGearReview;
    const current=selectedCharacters()[0];
    if (review && current?.id===review.id) {
      const blocked=fieldLoadoutError(current,{betweenCasts:true});
      if(blocked){error(blocked);return;}
    }
    autoGearReview=null;
    const clicked=event.target.closest('button');
    if(clicked)clicked.disabled=true;
    if(modal.dataset.page!=='auto-gear'||!review||selectedCharacters()[0]?.id!==review.id){error('Review Auto Gear again for this adventurer.');return;}
    if(issue({type:'gear-auto-apply',ids:[review.id],key:review.key},{quiet:true,close:true})){
      toast(`Equipped ${review.count} recommended ${review.count===1?'item':'items'}.`);
    }
    return;
  }

  if (modalAction === 'orders-supply-close') { closeModal(); return; }
  if (modalAction === 'shop') { shop(); return; }
  if (modalAction === 'export') { exportCurrentSave(); return; }
  if (modalAction === 'import') $('import-file').click();
  if (modalAction === 'logout') { showLeaveDialog(); return; }
  if (modalAction === 'leave-cancel') { closeModal(); return; }
  if (modalAction === 'leave-confirm' || modalAction === 'leave-anyway') { void leaveGame(modalAction==='leave-anyway'); return; }
  if (modalAction === 'leave-device') { void leaveGame(false,true); return; }
  if (modalAction === 'cloud-review') { void openCloudReview(); return; }
  if (modalAction === 'cloud-review-back') { closeCloudReview(); return; }
  if (modalAction === 'cloud-review-confirm') { void commitCloudReview(); return; }
  if (modalAction === 'cloud-review-export') {
    if(cloudResolution?.rawRemote)download(cloudResolution.rawRemote,'ragna-tactics-previous-cloud.json');
    return;
  }
  if (modalAction === 'owner-monitor') { openOwnerMonitor(); return; }
  if (modalAction === 'gm') { closeModal(); if (!gmEnabled) toggleGm(true); openGmConsole(); }
  if (modalAction === 'reset-chat') {
    try { localStorage.removeItem(CHAT_UI_KEY); } catch { /* non-critical */ }
    chatUi.tab = 'world'; chatUi.size = 'm'; chatUi.minimized = false;
    chatUi.hidden = Object.fromEntries(CHAT_CATEGORIES.map(([id]) => [id, false]));
    chatKey = ''; renderChat();
    toast('Chat layout reset to defaults.');
    return;
  }
  if (modalAction === 'reset') showModal('Begin another story?', '<p>This replaces the save on this device. Export your current save first if you want to keep it.</p><div class="modal-footer"><button data-modal-action="export">Export current save</button><button data-modal-action="reset-confirm" class="danger-button">Replace with a new save</button></div>');
  if (modalAction === 'reset-confirm') { void resetLocalCheckpoint(); }
});
document.addEventListener('change', event => {
  if(materialAutoDraft&&!materialAutoReview&&currentHubTab==='merchant'&&merchantMode==='sell') {
    const id=event.target.dataset.materialItem;
    if(id&&autoMaterialUnitPrice(id)){if(event.target.checked)materialAutoDraft.ids.add(id);else materialAutoDraft.ids.delete(id);return;}
    if(event.target.matches('[data-material-keep]')){materialAutoDraft.keep=event.target.value;return;}
  }

  if(autoSaleDraft&&!autoSaleReview&&currentHubTab==='merchant'&&merchantMode==='sell') {
    const id=event.target.dataset.autoSaleItem;
    if(id&&isAutoSaleItem(id)){if(event.target.checked)autoSaleDraft.ids.add(id);else autoSaleDraft.ids.delete(id);html('auto-sale-matches',autoSaleChoices());modal.querySelector('[data-auto-sale-item='+id+']')?.focus({preventScroll:true});return;}
    if(event.target.id==='auto-sale-slot'){autoSaleDraft.slot=event.target.value;html('auto-sale-matches',autoSaleChoices());return;}
  }
  if(event.target.id==='workspace-gear-type') {
    workspaceGearFilters={...newGearFilters(),query:workspaceGearFilters.query,kind:event.target.value}; renderWorkspace();
    $('workspace-gear-type')?.focus({preventScroll:true});return;
  }
  if (event.target.matches('[data-trade-check]') && tradeBulk && !tradeReview) {
    const uid = event.target.dataset.tradeCheck;
    const item = state.inventory.gearItems.find(v=>v.uid===uid);
    if (!item || bulkGearProtection(item,equippedGearIds(state))) return;
    if (event.target.checked) tradeSelection.add(uid); else tradeSelection.delete(uid);
    const {filtered,protection} = tradeInMatches();
    html('trade-bulk-tools',bulkSaleToolbar(filtered,protection)); return;
  }
  if (['trade-in-slot','trade-in-availability'].includes(event.target.id)) {
    if(event.target.id === 'trade-in-slot') tradeSlot = event.target.value;
    else tradeAvailability = event.target.value;
    tradePage = 0; tradeConfirmUid = ''; resetBulkSale();
    html('trade-in-results', tradeInResults()); return;
  }
  const control = event.target;
  const slot = control.dataset.workspaceSkillSlot ?? control.dataset.workspaceSkillAuto;
  if (slot !== undefined) {
    const c=selectedCharacters()[0], index=Number(slot), old=c.techniques?.slots[index];
    const toggling=control.type==='checkbox';
    issue({type:'technique-slot',ids:[c.id],slot:index,skillId:toggling ? old?.id || null : control.value || null,auto:toggling ? control.checked : old?.auto || false},{quiet:true});
  } else if ('buffToggle' in control.dataset) {
    const c = selectedCharacters()[0];
    if (c) {
      issue({ type: 'skill-buff-toggle', ids: [c.id], value: control.checked }, { quiet: true });
      if (modal.open && modal.dataset.page === 'skills') characterSkills(c); else renderWorkspace();
    }
  } else if (control.id === 'workspace-auto') {
    issue({type:'tactic-config',key:'autoSkill',value:control.checked},{quiet:true});
    renderWorkspace();
  } else if (control.id === 'field-support' && control.value) {
    const ally=control.value;
    control.blur();
    if (issue({type:'field-order',mapId:renderer.mapId,order:'support',allyId:ally},{quiet:true})) toast('Support order assigned.');
  } else if (control.id === 'auto-enabled') { syncAutoBattleControls(); }
  else if (control.id === 'auto-whole-map') { $('auto-range').disabled = control.checked; }
  else {
    const key = control.dataset.tacticsKey;
    if (key) {
      const value = key === 'autoSkill' ? control.checked : Number(control.value) / 100;
      const accepted = issue({ type: 'tactic-config', key, value }, { quiet: true });
      if (control.id === 'sheet-auto-skill') {
        if (!accepted) control.checked = !value;
        else if (modal.open && modal.dataset.page === 'skills' && selectedCharacters()[0]) characterSkills(selectedCharacters()[0]);
      } else {
        control.blur(); renderUI();
      }
    }
  }
});
document.addEventListener('toggle', event => {
  if (event.target.matches?.('.tactics-details')) tacticsExpanded = event.target.open;
  if (event.target.matches?.('.goals-drawer')) goalsExpanded = event.target.open;
}, true);
document.addEventListener('focusout', event => {
  if ($('inspector').contains(event.target) && !$('inspector').contains(event.relatedTarget)) queueMicrotask(renderUI);
});
document.addEventListener('input', event => {
  if(event.target.matches('[data-ore-quantity]')){
    const row=event.target.closest('[data-ore-recipe]'),{oreRecipe:from,oreTo:to}=row.dataset;
    const trader=findOreExchanger(state.characters,bagActiveCharacter()),quantity=Number(event.target.value);
    const blocked=oreExchangeBlock(state.inventory,trader,from,to,quantity);
    row.querySelector('[data-refine-convert]:not([data-ore-all])').disabled=Boolean(blocked);
    row.querySelector('[data-ore-quote]').textContent=blocked||`Total: ${number(quantity*ORE_EXCHANGE_COST.items)} ${ITEMS[from].name} + ${number(quantity*ORE_EXCHANGE_COST.zeny)} Zeny`;
    return;
  }
  if(event.target.id==='socket-card-search'){
    const {value,selectionStart,selectionEnd}=event.target;
    Object.assign(socketPicker,{query:value,page:0,selected:''});renderWorkspace();
    const search=$('socket-card-search');search?.focus({preventScroll:true});search?.setSelectionRange(selectionStart,selectionEnd);return;
  }
  if(event.target.id==='workspace-gear-query'){
    const {value,selectionStart,selectionEnd}=event.target;
    workspaceGearFilters={...newGearFilters(),kind:workspaceGearFilters.kind,query:value}; renderWorkspace();
    const search=$('workspace-gear-query');search?.focus({preventScroll:true});search?.setSelectionRange(selectionStart,selectionEnd);return;
  }
  if(event.target.id==='forge-picker-query'){
    forgeQuery=event.target.value;forgePickerPage=0;html('forge-picker-results',forgePickerResults(bagActiveCharacter()));return;
  }
  if(event.target.id==='auto-sale-query'&&autoSaleDraft&&!autoSaleReview){autoSaleDraft.query=event.target.value;html('auto-sale-matches',autoSaleChoices());return;}
  if (event.target.id==='trade-in-query') {
    tradeQuery=event.target.value; tradePage=0; tradeConfirmUid=''; resetBulkSale(); html('trade-in-results',tradeInResults()); return;
  }
  const key = event.target.dataset.tacticsKey;
  if (key && key !== 'autoSkill') event.target.parentElement.querySelector('output').value = event.target.value + '%';
  if (event.target.id === 'auto-range') $('auto-range-output').value = event.target.value + ' units';
});
$('roster').addEventListener('dblclick', event => {
  if (!state || !ready || event.shiftKey) return;
  const id = event.target.closest('[data-character]')?.dataset.character, c = state.characters.find(c => c.id === id);
  if (c) followRosterAdventurer(c);
});
$('roster').addEventListener('contextmenu', event => {
  const card = event.target.closest('[data-character]');
  if (!card || !state || !ready) return;
  event.preventDefault();
  setSelection(card.dataset.character);
  setWorkspace(true);
});
$('select-all').onclick = () => { selected = new Set(state.characters.map(c => c.id)); renderUI(); };
$('multi-select').onclick = () => { multiSelect = !multiSelect; $('multi-select').setAttribute('aria-pressed', multiSelect); $('multi-select').textContent = multiSelect ? 'Multi ✓' : 'Multi'; };
$('first-deploy').onclick = () => { selected = new Set(state.characters.map(c => c.id)); deployment(); };
$('dismiss-coach').onclick = () => { coachDismissed = true; renderUI(); };
$('workspace-close').onclick = () => setWorkspace(false);
if ($('theme-toggle')) {
  $('theme-toggle').onclick = () => setUiTheme(displaySettings.theme === 'dark' ? 'light' : 'dark');
}
if ($('sidebar-toggle')) {
  $('sidebar-toggle').onclick = () => {
    const collapsed = document.body.classList.toggle('maps-collapsed');
    activeMapRegion = null; mapRegionOpener = null;
    $('sidebar-toggle').setAttribute('aria-expanded', String(!collapsed));
    renderer?.resize?.(); renderer?.fit?.(); renderUI();
    setTimeout(() => { renderer?.resize?.(); renderer?.fit?.(); renderUI(); }, 220);
  };
}
$('gm-button').hidden = !gmEnabled;
$('gm-button').onclick = openGmConsole;
$('recruit-button').onclick = recruit; $('settings-button').onclick = settings; $('bag-button').onclick = bag; $('guide-button').onclick = fieldGuide; $('bounty-button').onclick = bountyBoard; $('book-button').onclick = collectionBook; $('pets-button').onclick = petsModal; $('guild-button').onclick = guildPanel; $('storage-button').onclick = storage; $('world-button').onclick = () => worldOverview();
html('field-hud-nav',hudButtons(null,{field:true}));
$('current-map-intel').onclick = () => {
  const mapId = renderer?.mapId;
  if (!ready || !MAPS[mapId]) return;
  closeMapRegion();
  const field=state.maps[mapId];
  const options={armory:armoryAdmitted(),forgeGear:unlocksForgeGear(),fieldCards:tracksStagedFieldCards(),monsterPortrait:id=>sprites.mapIntelPortrait(id)};
  showModal(MAPS[mapId].name,currentMapIntelMarkup(mapId,field,options),'MAP DATA');
  modal.dataset.page='map-intel';
  bindCurrentMapIntel($('modal-body'),mapId,field,options);
};
$('modal-close').onclick = closeModal;
$('zoom-in').onclick = () => { renderer.zoom(1.18); renderUI(); }; $('zoom-out').onclick = () => { renderer.zoom(1 / 1.18); renderUI(); };
$('fit-camera').onclick = () => { renderer.fit(); renderUI(); };
$('grid-button').onclick = () => { renderer.grid = !renderer.grid; $('grid-button').setAttribute('aria-pressed', renderer.grid); };
$('import-file').onchange = async event => {
  const file = event.target.files[0]; event.target.value = ''; if (!file) return;
  try {
    if (file.size > 2_000_000) throw new Error('This file is too large to be a save.');
    const loaded = decodeSave(await file.text());
    if(hasProtectedCardProgress(loaded.state)&&!allowCardMutation())throw new Error('This backup requires a verified card-compatible cloud save.');
    showModal('Restore this save?', `<p>This replaces your current save with ${loaded.state.characters.length} adventurers and ${number(loaded.state.inventory.zeny)} Zeny. Export your current save first to keep a copy.</p><div class="modal-footer"><button data-modal-action="export">Export current save</button><button class="primary" id="confirm-import">Restore save</button></div>`);
    $('confirm-import').onclick = async () => { if(releaseSaving||(needsExpandedSkillReader(loaded.state)&&!expandedSkillTraining())||(hasJobCatchUp(loaded.state)&&!jobCatchUpReady())||(hasTavernState(loaded.state)&&!tavernReady())||(hasProtectedCardProgress(loaded.state)&&!allowCardMutation()))return; if(towerLive)finishLiveTower(); closeModal(); state = loaded.state; noteCloudProgress(true); selected = new Set(state.characters.slice(0, 2).map(c => c.id)); await settle(loaded.elapsed); persist(); renderUI(); toast('Save restored.'); };
  } catch (err) { toast(err.message); }
};
let pointer = null, manualEnemyLock=null;

// This UI lock is separate from the simulator's auto-picked target, so a
// right-click move can clear chase state without clearing deliberate aim.
function rememberManualEnemy(unit,enemy){
  if(!unit||unit.hp<=0||!unit.mapId||unit.order==='retreat'||!enemy||enemy.hp<=0||
      !state.characters.includes(unit)||!state.maps[unit.mapId]?.monsters.includes(enemy))return false;
  if(manualEnemyLock?.state!==state||manualEnemyLock.mapId!==unit.mapId||manualEnemyLock.id!==enemy.id){
    manualEnemyLock={id:enemy.id,mapId:unit.mapId,ids:new Set(),state};
  }
  manualEnemyLock.ids.add(unit.id);
  return true;
}
function liveManualEnemy(){
  const lock=manualEnemyLock;
  if(!lock)return null;
  const enemy=lock.state===state&&state.maps[lock.mapId]?.monsters.find(m=>m.id===lock.id&&m.hp>0);
  if(!enemy)manualEnemyLock=null;
  return enemy||null;
}
function lockedEnemyFor(unit){
  const lock=manualEnemyLock;
  if(!lock||!unit||unit.hp<=0||unit.mapId!==lock.mapId||unit.order==='retreat'||!lock.ids.has(unit.id))return null;
  return liveManualEnemy();
}

const canvas = $('battlefield');
function floorPointAt(x,y,pointerType){
  const raw=renderer.world(x,y),b=mapBounds(renderer.mapId);
  let point={x:Math.max(-b.x,Math.min(b.x,raw.x)),y:Math.max(-b.y,Math.min(b.y,raw.y))};
  if(MAPS[renderer.mapId].importedSource&&!onFloor(renderer.mapId,point)){
    const nearby=projectedFloorAt(renderer.mapId,p=>renderer.screen(p),{x,y},pointerType==='touch'?8:3);
    if(nearby)point=nearby;
  }
  return point;
}
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('pointerdown', event => {
  if (!ready || mapTransition) return;
  // One deliberate gesture at a time, bound to the pointer that started it: a
  // second finger or stray hover must never hijack or restart an active drag.
  if (pointer || ![0,2].includes(event.button)) return;
  pointer = { down: true, id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, button: event.button, moved: false, shift: event.shiftKey };
  // Closing the tactics pane on pointerdown can resize the canvas before release.
  // Keep the floor the user pressed, rather than a newly shifted surface.
  const rect=canvas.getBoundingClientRect();
  pointer.floor=floorPointAt(event.clientX-rect.left,event.clientY-rect.top,event.pointerType);
  pointer.mapId=renderer.mapId;
  pointer.slop=event.pointerType==='touch'?9:5;
  if(event.button===0&&!orderMode)pointer.picks=renderer.pickActors(event.clientX-rect.left,event.clientY-rect.top,event.pointerType);
  try { canvas.setPointerCapture(event.pointerId); } catch { /* best-effort: the window handlers below still end the gesture */ }
  canvas.focus({ preventScroll: true });
});
canvas.addEventListener('pointermove', event => {
  if (!ready || mapTransition) return;
  const r = canvas.getBoundingClientRect(), x = event.clientX - r.left, y = event.clientY - r.top;
  previewPointer = { x, y, pointerType:event.pointerType };
  hovered = renderer.hit(x, y)?.id || null;
  if (pointer?.down && pointer.id === event.pointerId && pointer.button === 0) {
    if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > pointer.slop) pointer.moved = true;
    if (pointer.moved) renderer.pan(event.clientX - pointer.x, event.clientY - pointer.y);
    pointer.x = event.clientX; pointer.y = event.clientY;
  }
});
canvas.addEventListener('pointerup', event => {
  if (!pointer || pointer.id !== event.pointerId || !ready || mapTransition) return;
  const press = pointer; pointer = null;
  if (press.moved||press.mapId!==renderer.mapId||press.button!==event.button||
      Math.hypot(event.clientX-press.startX,event.clientY-press.startY)>press.slop) return;
  const r = canvas.getBoundingClientRect(), x = event.clientX - r.left, y = event.clientY - r.top;
  if(x<0||y<0||x>=r.width||y>=r.height)return;
  const p=press.floor;
  if(towerPilotLive){
    const view=towerPilotLive.view,h=renderer.pickActors(x,y,event.pointerType);
    const enemy=view?.maps[renderer.mapId]?.monsters.find(m=>m.id===(press.picks?.enemy??h.enemy)?.id&&m.hp>0);
    const hero=view?.characters.find(c=>c.id===h.hero?.id&&towerPilotLive.party.has(c.id));
    if(consumeManualAim(p,enemy,hero))return;
    if(hero&&!enemy){setSelection(hero.id,press.shift||multiSelect);return;}
    const ids=[...selected].filter(id=>towerPilotLive.party.has(id));
    if(issue(enemy?{type:'focus',targetId:enemy.id,ids}:{type:'move',point:p,ids},{quiet:true}))acknowledgePoint(event);
    return;
  }
  const hand=manualFieldMode()?manualActor():null;
  if (orderMode || press.button === 2) {
    const ids = state.characters.filter(c => selected.has(c.id) && c.mapId === renderer.mapId).map(c => c.id);
    if (issue({ type: orderMode || 'move', radius: Number(radiusControl.value), mapId: renderer.mapId, point: p, ids }, { quiet: true })) {
      acknowledgePoint(event);
      orderMode = null;
    }
  } else {
    // Keep a living actor that the visible pixels matched at press. It may
    // have animated or moved out from under the short release gesture.
    const monsters=state.maps[renderer.mapId]?.monsters||[];
    const enemyFor=pick=>pick&&monsters.find(m=>m.id===pick.id&&m.hp>0);
    const heroFor=pick=>pick&&state.characters.find(c=>c.id===pick.id&&c.mapId===renderer.mapId);
    const release=renderer.pickActors(x,y,event.pointerType);
    const enemy=enemyFor(press.picks?.enemy)||enemyFor(release.enemy);
    const hero=heroFor(press.picks?.hero)||heroFor(release.hero);
    const hit=(press.picks?.primary?.hero?heroFor(press.picks.primary):enemyFor(press.picks?.primary)) ||
      (release.primary?.hero?heroFor(release.primary):enemyFor(release.primary));
    if(hand&&localManualFieldLab())renderer.lastManualReviewInput={at:[x,y],hit:hit?.id||null,enemy:enemy?.id||null,
      pressed:press.picks?.primary?.id||null,released:release.primary?.id||null,gate:renderer.worldGateHit(x,y)};
    const aim=manualHotbar.currentAim();
    if(hand&&event.pointerType==='touch'&&aim?.mode==='ground'){
      const match=manualFieldTouchAim?.skillId===aim.skillId&&manualFieldTouchAim?.owner===hand.id&&
        manualFieldTouchAim?.mapId===renderer.mapId&&Math.hypot(p.x-manualFieldTouchAim.point.x,p.y-manualFieldTouchAim.point.y)<.78;
      if(!match){
        const preview=manualGroundReviewTarget(state,hand,aim.skillId,p);
        manualFieldTouchAim=preview.error?null:{point:p,skillId:aim.skillId,owner:hand.id,mapId:renderer.mapId};
        toast(preview.error||'Tap the same point again to cast.');
        renderUI();return;
      }
      const dest=manualFieldTouchAim.point;manualFieldTouchAim=null;
      consumeManualAim(dest,null,null);renderUI();return;
    }
    if(consumeManualAim(p,enemy,hero)){renderUI();return;}
    if (renderer.worldGateHit(x,y)) openWorldGate();
    else if (hit && !monsters.includes(hit)) setSelection(hit.id,press.shift||multiSelect);
    else if (hit) {
      selectedMonster = { mapId: renderer.mapId, id: hit.id };
      const owners=hand?(hand.order==='retreat'?[]:[hand]):selectedCharacters().filter(c=>c.mapId===renderer.mapId&&c.hp>0&&c.order!=='retreat');
      if(owners.length){
        for(const c of owners)rememberManualEnemy(c,hit);
        // A resolved enemy click is a new explicit order, not auto-chase.
        // Let it take over from a previous ground Move, but not a retreat.
        if(issue({type:'focus',targetId:hit.id,ids:owners.map(c=>c.id)},{quiet:true}))
          acknowledgePoint(event);
      }
    } else if(hand&&hand.order!=='retreat'&&issue({type:'move',mapId:renderer.mapId,point:p,ids:[hand.id]},{quiet:true})){
      manualEnemyLock=null;selectedMonster=null;manualFieldTouchAim=null;
      acknowledgePoint(event);
    }
  }
  renderUI();
});
canvas.addEventListener('pointerleave', () => { previewPointer = null; });
// The gesture must end no matter how the pointer goes away: an explicit cancel,
// capture being lost (element replaced, capture stolen), or a release that
// happens outside either canvas. Clearing is idempotent and never issues a
// click order — the pointerup handler above is the only path to orders.
canvas.addEventListener('pointercancel', () => { pointer = null; });
canvas.addEventListener('lostpointercapture', () => { pointer = null; });
$('hunt-here').onclick = () => {
  const unit = selectedCharacters().find(c => c.mapId === renderer.mapId);
  if (!unit) return toast('Select an adventurer on this field.');
  if (issue({ type: 'rally', mapId: renderer.mapId, ids: selectedCharacters().filter(c => c.mapId === renderer.mapId).map(c => c.id),
    radius: Number(radiusControl.value), point: { x: unit.x, y: unit.y } })) {
    orderMode = null; renderUI(); document.querySelector('[data-action="rally"]')?.focus();
  }
};
// Minimap: click or drag to jump the camera to a world point.
$('expand-minimap').onclick = () => {
  if (mapTransition) return;
  const map = MAPS[renderer.mapId];
  const rows = state.characters.map((c,index)=>`<button data-world-character="${c.id}"><strong>${index+1} · ${esc(c.name)}</strong><small>${c.mapId ? MAPS[c.mapId].name : 'Town'}</small></button>`).join('');
  showModal(map.name,`<canvas id="expanded-minimap" width="640" height="400" aria-label="Current map overview"></canvas><div class="atlas-roster">${rows}</div>`,'MAP NAVIGATION');
  const overview = $('expanded-minimap');
  renderer.drawMinimap(overview,state,selected);
  overview.onclick = event => {
    navigateMinimap(overview,event);
    closeModal();
  };
};
const minimap = $('minimap');
let minimapGesture = null;
const navigateMinimap = (canvas,event) => {
  if (!ready || mapTransition) return;
  const r = canvas.getBoundingClientRect();
  const mx = (event.clientX - r.left) * (canvas.width / r.width);
  const my = (event.clientY - r.top) * (canvas.height / r.height);
  // A click on a roster marker selects and follows that adventurer; empty ground
  // still just moves the camera.
  const unit = renderer.minimapCharacterAt(canvas, mx, my, state);
  if (unit) { selected = new Set([unit.id]); inspectorKey = ''; renderer.centerOn(unit); renderer.followId = unit.id; renderUI(); return; }
  renderer.centerOn(renderer.minimapToWorld(canvas, mx, my));
  renderUI();
};
minimap.addEventListener('pointerdown', event => {
  if (!ready || mapTransition || minimapGesture) return;
  minimapGesture = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  try { minimap.setPointerCapture(event.pointerId); } catch { /* best-effort */ }
});
minimap.addEventListener('pointermove', event => {
  if (!minimapGesture || minimapGesture.id !== event.pointerId) return;
  // A click recentres exactly once — on release. Movement past a small slop
  // turns the gesture into a drag, which then navigates continuously. Hover
  // or pointer re-entry without a held gesture never moves the camera.
  if (!minimapGesture.moved) {
    if (Math.hypot(event.clientX - minimapGesture.x, event.clientY - minimapGesture.y) < 4) return;
    minimapGesture.moved = true;
  }
  navigateMinimap(minimap, event);
});
minimap.addEventListener('pointerup', event => {
  if (!minimapGesture || minimapGesture.id !== event.pointerId) return;
  const click = !minimapGesture.moved;
  minimapGesture = null;
  if (click) navigateMinimap(minimap, event);
});
minimap.addEventListener('pointercancel', () => { minimapGesture = null; });
minimap.addEventListener('lostpointercapture', () => { minimapGesture = null; });
// Releases and cancels outside either canvas, plus a window losing focus, all
// end any active gesture. With pointer capture the canvases still receive the
// pointerup themselves; these window-level handlers only tidy state, so they
// can never issue orders or recenter on a release that was not meant for them.
window.addEventListener('pointerup', event => {
  if (pointer && pointer.id === event.pointerId) pointer = null;
  if (minimapGesture && minimapGesture.id === event.pointerId) minimapGesture = null;
});
window.addEventListener('pointercancel', event => {
  if (pointer && pointer.id === event.pointerId) pointer = null;
  if (minimapGesture && minimapGesture.id === event.pointerId) minimapGesture = null;
});
window.addEventListener('blur', () => { pointer = null; minimapGesture = null; });
$('find-unit').onclick = () => {
  if (mapTransition) return;
  const onMap = state.characters.filter(c => c.mapId === renderer.mapId);
  if (!onMap.length) return toast('No adventurers are on this field.');
  const index = onMap.findIndex(c => selected.has(c.id));
  const next = onMap[(index + 1) % onMap.length];
  selected = new Set([next.id]); inspectorKey = '';
  renderer.centerOn(next); renderer.followId = next.id;
  renderUI();
};
$('detail-toggle').onclick = () => {
  document.body.classList.toggle('detail-open');
  $('detail-toggle').setAttribute('aria-expanded', String(document.body.classList.contains('detail-open')));
};
$('stack-close').onclick = () => {
  document.body.classList.remove('detail-open');
  $('detail-toggle').setAttribute('aria-expanded', 'false');
};
// Wheel zoom keeps the viewport centre anchored: zooming must not steer the
// camera toward the cursor (the old cursor-anchored zoom read as camera drift
// whenever the mouse was off-centre). The buttons and keyboard use the same
// centre-anchored renderer.zoom with the same shared zoom limits.
canvas.addEventListener('wheel', event => { if (!ready || mapTransition) return; event.preventDefault(); if(renderer.fixedTowerCamera)return; renderer.zoom(Math.exp(-event.deltaY * 0.001)); renderUI(); }, { passive: false });
function closeAutoBattle({ focus = false } = {}) {
  const popover = $('auto-popover');
  if (!popover || popover.hidden) return;
  popover.hidden = true;
  $('auto-battle').setAttribute('aria-expanded', 'false');
  if (renderer) renderer.autoBattlePreview = [];
  if (focus) $('auto-battle').focus({preventScroll:true});
}
function syncAutoBattleControls() {
  const stand = $('auto-standing');
  const standing = stand.getAttribute('aria-pressed') === 'true';
  const enabled = $('auto-enabled').checked;
  const resumeHeld = enabled && !standing && selectedCharacters().some(canResumeAutoBattleHold);
  const chip = stand.querySelector('.auto-standing-state');
  const chipText = standing ? 'On' : 'Off';
  if (chip.textContent !== chipText) chip.textContent = chipText;
  const help = $('auto-movement-note');
  const helpText = !enabled ? 'Automatic targeting is off.' :
    resumeHeld ? 'An adventurer is holding position. Apply & resume lets them hunt again.' : '';
  if (help.textContent !== helpText) help.textContent = helpText;
  help.hidden = !helpText;
  const apply = $('auto-popover').querySelector('[data-auto-apply]');
  const applyText = resumeHeld ? 'Apply & resume' : 'Apply';
  if (apply.textContent !== applyText) {
    apply.textContent = applyText;
    apply.dataset.resumeHeld = String(resumeHeld);
  }
}
function autoBattleDialog() {
  const popover = $('auto-popover');
  if (!popover.hidden) { closeAutoBattle({focus:true}); return; }
  manualHotbar.cancel();
  const units = selectedCharacters();
  if (!units.length) return toast('Select adventurers first.');
  const settings = units[0].autoBattle || { enabled:true, target:'all', radius:32, wholeMap:false, standing:false };
  const maps = [...new Set(units.map(c => c.mapId).filter(Boolean))];
  if (!maps.length) maps.push(renderer.mapId);
  const monsters = maps.flatMap(id => state.maps[id].monsters).filter(m => !m.isFieldMvp && PLACED_MONSTERS.includes(m.kind));
  const entries = new Map();
  for (const m of monsters) {
    const def = MONSTERS[m.kind];
    const boss = def.mvp || (MAPS[m.mapId].boss && MAPS[m.mapId].monster === m.kind);
    const type = boss ? 'MVP' : m.isMiniBoss ? 'Mini-boss' : null;
    if (!m.isElite || !entries.has(m.kind)) entries.set(m.kind, {kind:m.kind, type});
    if (m.isElite) entries.set('elite:' + m.kind, {kind:m.kind, type:'Elite'});
  }
  if (settings.target !== 'all' && !entries.has(settings.target)) {
    const elite = settings.target.startsWith('elite:');
    const kind = elite ? settings.target.slice(6) : settings.target;
    if (MONSTERS[kind]) entries.set(settings.target, {kind, type:elite ? 'Elite' : MONSTERS[kind].mvp ? 'MVP' : null});
  }
  const rows = [...entries.entries()].sort((a,b) => MONSTERS[a[1].kind].name.localeCompare(MONSTERS[b[1].kind].name) || Number(a[0].startsWith('elite:')) - Number(b[0].startsWith('elite:')));
  popover.innerHTML = `<div class="auto-settings">
    <div class="auto-popover-heading"><div><span class="eyebrow">FIELD AUTOMATION</span><h3>Auto-battle</h3></div><button type="button" data-auto-cancel aria-label="Close auto-battle settings">×</button></div>
    <p>${units.length === 1 ? esc(units[0].name) : `${units.length} selected adventurers`}${units.length > 1 ? ' · applying replaces their settings' : ''}</p>
    <label class="auto-enabled"><input id="auto-enabled" type="checkbox" ${settings.enabled ? 'checked' : ''}> Automatically target monsters</label>
    <fieldset class="auto-targets"><legend>Target monsters</legend>
      <label><input type="radio" name="auto-target" value="all" ${settings.target === 'all' ? 'checked' : ''}><span><strong>All monsters</strong><small>Field MVPs require manual focus</small></span></label>
      ${rows.map(([id,entry]) => `<label><input type="radio" name="auto-target" value="${esc(id)}" ${settings.target === id ? 'checked' : ''}><span><strong>${esc(MONSTERS[entry.kind].name)} ${entry.type ? `<em class="auto-badge auto-badge-${entry.type === 'MVP' ? 'mvp' : entry.type === 'Elite' ? 'elite' : 'mini'}">[${entry.type}]</em>` : ''}</strong><small>Lv. ${[...new Set(monsters.filter(m => m.kind === entry.kind).map(monsterLevel))].sort((a,b)=>a-b).join('/') || monsterLevel({kind:entry.kind,mapId:maps[0]})}</small></span></label>`).join('')}
    </fieldset>
    <div class="auto-range-setting"><label for="auto-range"><strong>Hunting range</strong><output id="auto-range-output">${settings.radius} units</output></label>
      <input id="auto-range" type="range" min="3" max="${MAX_AUTO_BATTLE_RADIUS}" step="1" value="${settings.radius}" ${settings.wholeMap ? 'disabled' : ''}>
      <label><input type="checkbox" id="auto-whole-map" ${settings.wholeMap ? 'checked' : ''}> Cover the whole map</label>
      <small>Range follows the adventurer. Marked hunting areas and support orders still have their own boundaries.</small></div>
    <button type="button" id="auto-standing" data-auto-standing aria-label="Stand still" aria-describedby="auto-standing-detail" aria-pressed="${Boolean(settings.standing)}">
      <span>Stand still<span id="auto-standing-detail">Attack or cast in range without chasing</span></span>
      <span class="auto-standing-state" aria-hidden="true"></span>
    </button>
    <label class="auto-enabled"><input id="auto-skills-only" type="checkbox" ${settings.skillsOnly ? 'checked' : ''}> Skills only (wait when no skill is available)</label>
    <p id="auto-movement-note" hidden></p>
    <div class="auto-popover-actions"><button type="button" data-auto-cancel>Cancel</button><button type="button" class="primary" data-auto-apply>Apply</button></div>
  </div>`;
  syncAutoBattleControls();
  popover.hidden = false;
  // On a phone, keep the selected adventurer and range visible above the
  // compact, scrollable drawer while the setting is being adjusted.
  const onField = units.find(c => c.mapId === renderer.mapId && c.hp > 0);
  if (onField && (window.innerWidth <= 680 || matchMedia('(max-width: 1000px) and (max-height: 500px) and (orientation: landscape)').matches)) {
    // A cold short-landscape field can first get a nonzero canvas when
    // this panel opens. Finish the initial fit before setting follow.
    if (!renderer.initialized) renderer.resize();
    renderer.centerOn(onField);
    renderer.followId = onField.id;
  }
  $('auto-battle').setAttribute('aria-expanded', 'true');
  $('auto-enabled').focus({preventScroll:true});
}
function autoRangePreview() {
  if ($('auto-popover').hidden) return [];
  const options = { enabled:$('auto-enabled').checked, radius:Number($('auto-range').value), wholeMap:$('auto-whole-map').checked,
    standing:$('auto-standing').getAttribute('aria-pressed') === 'true' };
  return selectedCharacters().filter(c => c.mapId === renderer.mapId && c.hp > 0).map(c => ({
    ...autoBattleArea(state, options.enabled && options.standing && c.order === 'focus' ? {...c, order:'farm'} : c, options, true), characterId:c.id, characterX:c.x, characterY:c.y,
  }));
}
document.addEventListener('keydown', event => {
  if(event.key==='Escape' && commandTab==='party' && !modal.open && $('auto-popover').hidden){
    closePartyTray({restoreFocus:true});event.preventDefault();return;
  }
  if (event.key === 'Escape' && !$('auto-popover').hidden) { closeAutoBattle({focus:true}); event.preventDefault(); return; }
  if (!ready || modal.open || tavern?.open || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey ||
      event.target?.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target?.tagName)) return;
  if(!event.shiftKey&&manualHotbar.key(event)){event.preventDefault();return;}
  const key = event.key.toLowerCase();
  if (key === 'escape') {
    if(manualHotbar.cancel()){event.preventDefault();renderUI();return;}
    const actor=manualActor();
    if(!workspaceOpen&&actor?.cast?.kind==='manual-skill'){
      if(issue({type:'manual-skill-cancel',ids:[actor.id],mapId:renderer.mapId},{quiet:true}))event.preventDefault();
      return;
    }
    if (activeMapRegion) { closeMapRegion({ focus: true }); event.preventDefault(); return; }
    if (workspaceOpen) setWorkspace(false); else orderMode = null;
  }
  else if (key === 'c') { setWorkspace(!workspaceOpen); }
  else if (key === 'm') { manualHotbar.cancel();orderMode = 'move'; }
  else if (key === 'f') renderer.fit();
  else if (key === 'g') $('find-unit').click();
  else if (key === '+' || key === '=') renderer.zoom(1.15);
  else if (key === '-') renderer.zoom(1 / 1.15);
  else if ({ r: 'resume', t: 'retreat' }[key]) issue({ type: { r: 'resume', t: 'retreat' }[key] });
  else if (key === 'o') autoBattleDialog();
  else if (event.key === '`' && gmEnabled) { gmConsole?.isOpen?.() ? gmConsole.close() : openGmConsole(); }
  else return;
  event.preventDefault(); renderUI();
});
combatAudio.setAttackPlaybackPaused(document.hidden);
document.addEventListener('visibilitychange', () => {
  combatAudio.setAttackPlaybackPaused(document.hidden);
  reconcileTabVisibility();
});
// Reloading a failed sign-in must not stamp a partially replayed save as current.
window.addEventListener('pagehide', () => { if(ready)persist(); });

function frame(now) {
  requestAnimationFrame(frame);
  if(releaseSaving||fieldAwardFreeze||cardCommitNeedsReload){lastTime=now;return;}
  if (!ready || !state || document.hidden || settling || resumeJob || resumeRetry) { lastTime = now; return; }
  if (tabAway.pending) { lastTime = now; void resumeHiddenProgress(); return; }
  if(towerPilotLive){drawOwnerTowerPilot(now);return;}
  if(soloActive){
    const active=soloActive;
    const elapsed=Math.max(0,Math.min((now-lastTime)/1000,.25));
    lastTime=now;accumulator+=elapsed;
    if(active.frame&&!active.done&&state.characters.some(c=>c.mapId&&!active.crew.has(c.id))){
      const before=farmProgressKey(state);
      while(accumulator>=STEP){tick(state,STEP,{isolatedMap:active.mapId,isolatedIds:active.crew});accumulator-=STEP;}
      if(farmProgressKey(state)!==before){active.offMapDirty=true;noteCloudProgress();}
      active.view=null;
    }else accumulator=0;
    pulseSoloControls(now);
    const view=active.view??=soloMvpView(state,active.mapId,active.frame,active.targetId);
    renderer.capturePositions(view);
    renderer.draw(view,selected,hovered,Math.min(.1,accumulator),null,elapsed);
    if(active.frame&&!mapTransition)combatAudio.observe(view,renderer.mapId);
    if(now-lastMinimap>=100){renderer.drawMinimap($('minimap'),view,selected);lastMinimap=now;}
    if(mapTransition&&renderer.fieldArt.current?.id===mapTransition&&renderer.fieldArt.current?.status!=='loading'){
      setMapTransition(null);void mapMusic?.showMap(renderer.mapId);
    }
    return;
  }
  const elapsed = Math.min((now - lastTime) / 1000, 0.5);
  if(towerLive){revealTowerRoom(now);tickTowerWalk(towerLive,elapsed);}
  accumulator += elapsed; lastTime = now;
  const advanced = accumulator >= STEP;
  while (accumulator >= STEP) {
    renderer.capturePositions(state);
    if(towerLive){
      const before=towerLive.fight.run.phase;
      stepTowerFight(towerLive.fight,1);
      renderer.towerWarning=towerLive.fight.bossPattern?.warning||null;
      renderer.towerGate=['cleared','complete'].includes(towerLive.fight.run.phase);
      if(before!==towerLive.fight.run.phase){renderTowerControls();if(towerLive.fight.run.phase==='cleared'){noteCloudProgress(true);persist();}}
    }else tick(state);
    // Observe fresh field cues at the simulation step that made
    // them. A slow foreground frame can otherwise age a valid hit past the
    // stale/replay filter before the renderer gets a chance to hear it.
    if(manualFieldMode()&&!mapTransition&&!resumeScenePending&&!document.hidden)combatAudio.observe(state,renderer.mapId);
    accumulator -= STEP;
  }
  if (advanced) noteCloudProgress();
  syncPotionRestock();
  // Safety save when a unit changes maps (retreat arrival, expedition,
  // farm switch): meaningful progress lands between minute ticks.
  const mapSig = state.characters.map(c => c.mapId || '-').join('|');
  if (lastMapSig !== null && mapSig !== lastMapSig) persist();
  lastMapSig = mapSig;
  const art = renderer.fieldArt.current;
  const fieldReady = !mapTransition || (art?.id === mapTransition && art.status !== 'loading');
  // Don't repaint the old field at device rate under the private Tower lobby.
  // The world tick, progress recording and saves continue independently.
  const towerLobbyCovered=!mapTransition&&!resumeScenePending&&
    (pilotEntryPending||Boolean(towerPilotLobby&&modal.open&&$('tower-start-floor')));
  if (fieldReady&&!towerLobbyCovered) {
    if (resumeScenePending) renderer.resetAfterCatchup(state);
    const preview = orderMode === 'rally' && previewPointer ? renderer.world(previewPointer.x, previewPointer.y) : null;
    const aim=manualHotbar.currentAim();
    renderer.manualGroundAim=aim?.mode==='ground'&&previewPointer
      ? {point:renderer.world(previewPointer.x,previewPointer.y),radius:SKILLS[aim.skillId]?.radius||2.6} : null;
    if(renderer.manualGroundAim&&!onFloor(renderer.mapId,renderer.manualGroundAim.point))renderer.manualGroundAim=null;
    renderer.manualFieldOverlay=null;
    if(manualFieldMode()){
      primeManualFieldArt();
      const hand=manualActor(), mouse=previewPointer?.pointerType==='mouse'?previewPointer:null;
      const point=mouse?floorPointAt(mouse.x,mouse.y,'mouse'):null;
      const touch=manualFieldTouchAim?.skillId===aim?.skillId&&manualFieldTouchAim?.owner===hand?.id&&
        manualFieldTouchAim?.mapId===renderer.mapId?manualFieldTouchAim?.point:null;
      if(!aim)manualFieldTouchAim=null;
      const pick=touch||point;
      const armed=hand&&aim?.mode==='ground'&&pick?manualGroundReviewTarget(state,hand,aim.skillId,pick):null;
      const activeCast=hand?.cast?.kind==='manual-skill'&&hand.cast.point?hand.cast:null;
      // Ground-target skills have distinct visuals: movement/placement use the
      // native tile, while damage and support show their own effect footprint.
      const activeStyle=activeCast?manualGroundReviewStyle(activeCast.skillId):null;
      const pointCast=activeStyle?.kind==='point';
      const aoe=activeCast&&!pointCast
        ?{...activeStyle,point:activeCast.point,casting:true}
        :armed&&!armed.error&&armed.kind!=='point'?armed:null;
      const cursor=aim?(armed?.error?'denied':'target'):((mouse&&renderer.hit(mouse.x,mouse.y)&&!renderer.hit(mouse.x,mouse.y).hero)?'attack':'default');
      const floor=pointCast?activeCast.point:armed?.kind==='point'?armed.point:!aim&&point&&onFloor(renderer.mapId,point)?point:null;
      renderer.manualFieldOverlay={aoe,mouse:orderMode?null:mouse,cursor,floor:orderMode?null:floor};
      const fieldCursor=orderMode?'crosshair':manualFieldCursorReady()?'none':aim?'crosshair':hovered?'pointer':'grab';
      if(canvas.style.cursor!==fieldCursor)canvas.style.cursor=fieldCursor;
      renderer.manualGroundAim=null;
    }else if(canvas.style.cursor==='none')canvas.style.cursor=orderMode||aim?'crosshair':hovered?'pointer':'grab';
    renderer.autoBattlePreview = autoRangePreview();
    // Check even if the owner is currently deselected, so a re-spawn using
    // the same encounter ID cannot revive a previously dead lock.
    if (selectedMonster && !selectedMonsterDetails(selectedMonster, renderer.mapId, state.maps[renderer.mapId])) selectedMonster = null;
    const locked=liveManualEnemy();
    renderer.lockedEnemyId=locked&&locked.mapId===renderer.mapId&&state.characters.some(c=>
      selected.has(c.id)&&c.mapId===locked.mapId&&c.hp>0&&c.order!=='retreat'&&manualEnemyLock.ids.has(c.id))?locked.id:null;
    renderer.draw(state, selected, hovered, accumulator, preview && { ...preview, radius: Number(radiusControl.value) }, elapsed);
    if(!mapTransition)combatAudio.observe(state,renderer.mapId);
    if (mapTransition || resumeScenePending || now - lastMinimap >= 100) {
      renderer.drawMinimap($('minimap'), state, selected);
      if (modal.open && $('expanded-minimap')) renderer.drawMinimap($('expanded-minimap'),state,selected);
      lastMinimap = now;
    }
    if (resumeScenePending) {
      resumeScenePending = false;
      revealBackgroundField();
    }
    if (mapTransition) {
      // Reveal only after both new canvases draw; failures keep the fallback.
      setMapTransition(null);
      void mapMusic?.showMap(renderer.mapId);
      if (art.status === 'fallback') toast('Full scenery could not load. Showing the simpler map.');
    }
  }
  if (!towerLobbyCovered && now - lastUI > 500) { if(towerLive)renderTowerControls(); renderUI(); lastUI = now; }
  updateSaveCountdown(now);
  if (now - lastSave >= AUTOSAVE_INTERVAL_MS) scheduledSave();
}
async function resetLocalCheckpoint(){
  if(!writable||isProtectedCardSave(currentKeys))return;
  try {await overflowSaves.remove(currentKeys.saveKey);}catch{
    toast('Could not clear the device checkpoint. No browser copy was removed.');
    return;
  }
  localStorage.removeItem(currentKeys.saveKey);
  localStorage.removeItem(currentKeys.backupKey);
  location.reload();
}
const fieldRecoveryBackupKey=(keys,intent)=>validFieldNonce(intent?.nonce)?keys.saveKey+':field-recovery-backup:'+intent.nonce:null;
async function fieldRecoveryCopy(keys,intent,rawCloud){
  const key=fieldRecoveryBackupKey(keys,intent);
  if(!key)return null;
  await overflowSaves.prime([key]).catch(()=>{});
  const existing=savedDevice.getItem(key);
  if(existing){try{decodeSave(existing);return {key,raw:existing,stored:true};}catch{return null;}}
  const primary=savedDevice.getItem(keys.saveKey), backup=savedDevice.getItem(keys.backupKey);
  const raw=[primary,backup].find(value=>{
    if(!value||value===rawCloud)return false;
    try{decodeSave(value);return true;}catch{return false;}
  });
  return raw?{key,raw,stored:false}:null;
}
async function keepFieldRecoveryCopy(copy){
  if(!copy)return false;
  if(!copy.stored){
    try{localStorage.setItem(copy.key,copy.raw);}
    catch{await overflowSaves.put(copy.key,copy.raw,{held:false});}
  }
  return savedDevice.getItem(copy.key)===copy.raw;
}
async function offerFieldCardConflict(rawCloud,checkpoint,keys,session,intent){
  failure('A newer cloud save could not confirm this field-card award. Neither copy was changed.',true);
  const panel=$('loading').querySelector('.recovery-actions');
  const copy=await fieldRecoveryCopy(keys,intent,rawCloud);
  const exportLocal=panel?.querySelector('button');
  if(exportLocal){
    exportLocal.textContent='Download this device’s save';
    exportLocal.disabled=!copy;
    if(copy)exportLocal.onclick=()=>download(copy.raw,'ragna-tactics-device-before-field-card-recovery.json');
  }
  if(!panel)return;
  const useCloud=document.createElement('button');useCloud.textContent='Back up device copy and open cloud save';
  useCloud.disabled=!copy;
  useCloud.onclick=async()=>{
    if(useCloud.disabled||keys!==currentKeys||session.token!==currentSession?.token)return;
    useCloud.disabled=true;
    try{
      // Preserve a dedicated, non-rotating backup before changing the primary.
      // A reload midway reads this same intent key, never the new cloud primary.
      if(!await keepFieldRecoveryCopy(copy))throw new Error('Backup could not be verified.');
      download(copy.raw,'ragna-tactics-device-before-field-card-recovery.json');
      if(overflowSaves.hasProtectedMeta(keys.saveKey))await overflowSaves.put(keys.saveKey,rawCloud,{held:false});
      else localStorage.setItem(keys.saveKey,rawCloud);
      if(savedDevice.getItem(keys.saveKey)!==rawCloud||savedDevice.getItem(copy.key)!==copy.raw)throw new Error('Recovery could not be verified.');
      await rememberCheckpoint(keys,checkpoint);
      clearUnconfirmedExit(savedDevice,keys);
      await clearCardMutationIntent(keys);
      if(savedDevice.getItem(cardMutationMetaKey(keys)))throw new Error('Pending record could not be cleared.');
      location.reload();
    }catch{
      useCloud.disabled=false;
      renderLoginLoading($('loading'),{phase:'Could not keep a verified device backup. The cloud save was not changed.'});
    }
  };
  panel.append(useCloud);
}
function failure(message, recoverable = false) {
  $('login-screen').hidden = true;
  renderLoginLoading($('loading'), {phase: message});
  $('loading').setAttribute('aria-busy','false');
  $('loading').classList.add('loading-failed');
  if (!recoverable) {
    const div = document.createElement('div'); div.className = 'recovery-actions';
    const retry = document.createElement('button'); retry.textContent = 'Try again';
    retry.onclick = () => location.reload();
    div.append(retry);
    if (currentSession?.mode === 'cloud') {
      const signIn = document.createElement('button'); signIn.textContent = 'Back to sign in';
      signIn.onclick = () => { clearBrowserSession(); location.reload(); };
      div.append(signIn);
    }
    $('loading').append(div);
  }
  if (recoverable) {
    const div = document.createElement('div'); div.className = 'recovery-actions';
    const exportButton = document.createElement('button'); exportButton.textContent = 'Export unreadable save'; exportButton.onclick = () => download(savedDevice.getItem(currentKeys.saveKey) ?? savedDevice.getItem(currentKeys.backupKey) ?? '', 'ragna-tactics-recovery.json');
    const reset = document.createElement('button'); reset.textContent = 'Start a new save'; reset.onclick = () => { if (confirm('Replace the unreadable local save? Export it first if you want to keep it.')) { void resetLocalCheckpoint(); } };
    div.append(exportButton); if(!isProtectedCardSave(currentKeys))div.append(reset); $('loading').append(div);
  }
}
async function acquireWriter() {
  if (!navigator.locks) throw new Error('This browser cannot safely coordinate saves. Open the game in a current Chrome, Edge, Firefox, or Safari browser on localhost or HTTPS.');
  return new Promise(resolve => {
    navigator.locks.request(`ragna-tactics:guild-writer:${writerSaveKey(currentKeys)}`, { ifAvailable: true }, async lock => {
      if (!lock) { resolve(false); return; }
      resolve(true);
      await new Promise(() => {}); // Browser releases the lock when this tab closes.
    }).catch(() => resolve(false));
  });
}
function canSaveRelease() {
  return ready && writable && !settling && !resumeJob && !resumeRetry && !tabAway.pending && !document.hidden;
}
async function tryConfirmCloudAfterReconnect(verifiedMemorySnapshot=null) {
  if(cardCommitNeedsReload)return false;
  const session=currentSession, keys=currentKeys;
  if(session?.mode!=='cloud'||!session.token)return false;
  const api=getApiBase();
  const [listing,profile]=await Promise.all([cloudListSaves(api,session.token),cloudMe(api,session.token,undefined,cardProfileOptions)]);
  if(session!==currentSession||keys!==currentKeys||profile?.username?.toLowerCase()!==session.profileId
    ||(session.slot!==1&&profile.singlePlayer)||!listing?.saves||typeof listing.saves!=='object'||Array.isArray(listing.saves))return false;
  const guarded=supportsSaveCheckpoint(profile), capable=isProtectedCardSave(keys)&&supportsCardSave(profile);
  if(isProtectedCardSave(keys)&&(!capable||(!listing.saves[session.slot]&&!cardSlotEmptyConfirmed)))return false;
  const remote=listing.saves[session.slot]
    ? await cloudGetSave(api,session.token,session.slot,undefined,cardReadOptions(capable,guarded))
    : null;
  if(session!==currentSession||keys!==currentKeys)return false;
  const raw=verifiedMemorySnapshot??savedDevice.getItem(keys.saveKey);
  const retry=planCloudSaveRetry(savedDevice,keys,{
    remoteRaw:remote===null?null:JSON.stringify(remote.envelope),localRaw:raw,
    guarded,checkpoint:remote?.checkpoint,sessionCheckpoint:cloudConflictGuard?cloudToken:null,
  });
  if(retry.kind==='write'){
    negotiatedSaveCodec=profile.saveCodec??null;
    cloudConflictGuard=true;cloudToken=retry.checkpoint;cloudConflict=false;cloudWriteAllowed=true;cardSaveCapable=capable;
    return syncCloudSave(true,verifiedMemorySnapshot);
  }
  if(retry.kind==='conflict'){cloudConflict=true;return false;}
  if(retry.kind!=='already-saved')return false;
  noteCloudProgress();
  if(savedProgressKey(state)!==savedProgressKey(retry.state))return false;
  cloudSaveGuard.confirm(checkpointProgress);
  cloudCheckpointRevision=checkpointRevision;
  cloudOnlyAckRevision=verifiedMemorySnapshot?checkpointRevision:-1;
  if(retry.matchesBrowser)clearUnconfirmedExit(savedDevice,keys);
  const confirmed=cloudCheckpointIsCurrent();
  if(confirmed)$('save-status').textContent=verifiedMemorySnapshot?'Cloud save confirmed · no browser copy':'Cloud save confirmed';
  return confirmed;
}
async function saveForRelease() {
  if(releaseSaving||!canSaveRelease())return {ok:false,reason:'busy'};
  releaseSaving=true;
  const release=()=>{releaseSaving=false;};
  try{
    // Re-use an earlier timed-out flush; a Retry must not schedule a second
    // uncertain write. If progress changed, the normal dirty guard will
    // withhold confirmation and the next retry can save the new checkpoint.
    let verifiedMemorySnapshot=null, deviceAttempt=null;
    if(!exitSyncAttempt&&!persist()){
      // A full browser must not prevent checking whether the same account's
      // cloud writer can be resumed safely. Validate what would be sent first.
      const snapshot=prepareMemoryCloudSnapshot();
      if(!snapshot.raw)return {ok:false,reason:snapshot.reason,release};
      verifiedMemorySnapshot=snapshot.raw;
      if(localSaveFailure==='local-full')deviceAttempt=storeOverflowSnapshot(snapshot);
    }
    if(currentSession?.mode!=='cloud'){
      const saved=deviceAttempt?await waitForExitStep(()=>deviceAttempt,9000):durableOnDevice();
      return {ok:saved&&durableOnDevice(),localSaved:saved&&durableOnDevice(),reason:localSaveFailure,release};
    }
    noteCloudProgress();
    if(!exitSyncAttempt){
      const attempt=Promise.resolve().then(()=>cloudReady()?syncCloudSave(true,verifiedMemorySnapshot):tryConfirmCloudAfterReconnect(verifiedMemorySnapshot)).catch(()=>false);
      exitSyncAttempt=attempt;
      void attempt.finally(()=>{if(exitSyncAttempt===attempt)exitSyncAttempt=null;}).catch(()=>{});
    }
    const attempt=exitSyncAttempt;
    const confirmed=await waitForExitStep(()=>attempt,9000);
    const ok=confirmed===true&&canSaveRelease()&&cloudCheckpointIsCurrent();
    if(!ok&&deviceAttempt)await waitForExitStep(()=>deviceAttempt,500);
    return {ok,localSaved:durableOnDevice(),release,reason:cloudConflict?'conflict':exitSyncAttempt?'pending':saveError&&!cloudWriteAllowed?'cloud-paused':saveError?localSaveFailure:'unconfirmed'};
  }catch{return {ok:false,localSaved:false,reason:'unconfirmed',release};}
}
async function saveForLocalReload() {
  if(releaseSaving||!canSaveRelease())return {ok:false,reason:'busy'};
  releaseSaving=true;
  const release=()=>{releaseSaving=false;};
  const saved=persist();
  if(!saved){
    const snapshot=localSaveFailure==='local-full'?prepareMemoryCloudSnapshot():null;
    if(!snapshot?.raw)return {ok:false,reason:snapshot?.reason??localSaveFailure,release};
    if(!await waitForExitStep(()=>storeOverflowSnapshot(snapshot),9000)||!durableOnDevice())
      return {ok:false,reason:localSaveFailure,release};
  }
  if(currentSession?.mode==='cloud'&&!unconfirmedExitHeld(savedDevice,currentKeys)&&!holdUnconfirmedExit(savedDevice,currentKeys))
    return {ok:false,localSaved:true,reason:'unconfirmed',release};
  return {ok:true,localSaved:true,loadedLocally:true,release};
}
function startReleasePrompt() {
  stopReleasePrompt();
  const revision=document.querySelector('meta[name="ragna-release"]')?.content;
  // Demo-only stale revision exercises the real checkpoint/reload path
  // without altering production behavior or touching a real player's save.
  const demo=previewHost && currentSession?.mode==='test' && loginParams.get('update-preview')==='1';
  stopReleasePrompt=mountReleasePrompt({
    revision:demo ? (revision?.startsWith('0')?'1111111111111111':'0000000000000000') : revision,
    banner:$('release-prompt'),isReady:canSaveRelease,saveForUpdate:saveForRelease,exportSave:exportCurrentSave,prepareLocalReload:saveForLocalReload,
    navigate:(url,{loadedLocally=false}={})=>{
      const pinned=loadedLocally&&unconfirmedExitHeld(savedDevice,currentKeys);
      if(!canSaveRelease()||(currentSession?.mode==='cloud'&&!pinned&&!cloudCheckpointIsCurrent()))throw Error('Wait for the game to finish saving.');
      if(demo){
        const next=new URL(url);
        next.searchParams.delete('update-preview');
        location.replace(next.href);
      }else location.replace(url);
    },
  });
}
function testLoginHost() {
  const host = location.hostname;
  return ['localhost','127.0.0.1','[::1]'].includes(host);
}
const loginParams = new URLSearchParams(location.search);
const previewHost = !isTowerPilotPagesHost(location.hostname)&&['.ragna-t.pages.dev','.ragna-tactics.pages.dev']
  .some(suffix=>location.hostname.endsWith(suffix));
const loginDemo = previewHost || (testLoginHost() && loginParams.get('auth-preview') === '1');
// Pages preview entry uses a local test profile by design. Don't require a
// hidden URL flag to show the Tavern there; keep localhost test opt-in.
const tavernGuestPreview = previewHost || (testLoginHost() && navigator.webdriver &&
  loginParams.get('tavern-preview') === '1');
function canEnterTavern() {
  const test=currentSession?.mode==='test';
  const redesignDemo=currentSession?.profileId==='interface-workshop-demo'&&
    loginParams.get('hud-demo')==='1'&&(previewHost||testLoginHost());
  return currentSession?.mode==='cloud'||(test&&(tavernGuestPreview||redesignDemo));
}

function showLogin(error = '') {
  clearOwnerMonitor(); ownerMonitorSession = null;
  stopReleasePrompt();
  $('loading').hidden = true;
  renderLoginScreen($('login-screen'), {
    storage: localStorage, preview: loginDemo,
    allowTestSkip: testLoginHost() && navigator.webdriver,
    initialError: error,
    handlers: {
      onCloudSession: ({ username, token, isGm, newRegistration }) => enterGame({
        mode: 'cloud', username, profileId: username.toLowerCase(), token, isGm, slot: 1,
      }, {newRegistration}),
      onPreviewEnter: () => enterGame(testSession()),
      onSkip: () => enterGame(testSession()),
    },
  });
  moveMusicToLogin(true);
  void mapMusic?.showMap(TITLE_MUSIC_SCENE);
}

async function enterGame(session, {newRegistration=false} = {}) {
  tabAway.reset();
  clearOwnerMonitor(); ownerMonitorSession = null;
  stopWorldChat();
  clearAccountChat();
  currentSession = session;
  negotiatedSaveCodec = null;
  skillRefundReaderReady=false;jobCatchUpReaderReady=false;tavernV1=false;
  soloSaveV2=false;soloControlsEnabled=false;potionCarryV1=false;skillRankV1=false;expandedTravelPacks=false;gearEnchantV1=false;mixedEnchantRolls=false;fieldCardV1=false;fieldCardPilot=false;gearEnchantCost=0;fieldEnchantDust=false;plainEnchantDrops=false;forgeGearCatalog=false;armoryGearCatalog=false;closeSoloControls();
  if(session.mode==='test'&&['interface-workshop-demo','dec10-ui-polish-demo'].includes(session.profileId))expandedTravelPacks=true;
  cloudConflictGuard=false;cloudToken=null;cloudConflict=false;cardSaveCapable=false;cardSlotEmptyConfirmed=false;cardCommitNeedsReload=false;cardStorageBlocked=false;
  cloudWriteAllowed = false;
  $('login-screen').hidden = true;
  const loading = $('loading');
  renderLoginLoading(loading, {percent:0, phase: session.mode === 'cloud' ? 'Finding your save…' : 'Gathering your adventurers…'});
  let localOnly = false, acceptedCloudState = null, cloudMemoryLoad = null, emptyCloud = false;
  let cleanCloudRead = null;
  try {
    if (session.mode === 'cloud') {
      const api = getApiBase(localStorage);
      const accountRealm = accountCacheRealm(api);
      const cacheProfile=accountRealm?`realm:${encodeURIComponent(accountRealm)}:${session.profileId}`:session.profileId;
      const checkpointKeys=[1,2,3].flatMap(slot=>{const k=saveKeysFor(cacheProfile,slot);const p=protectedCardSaveKeys(k);return [k.saveKey,k.backupKey,p.saveKey,p.backupKey];});
      await overflowSaves.prime(checkpointKeys).catch(()=>{});
      const named = pickPlayerSave(savedDevice, session.profileId, null, session.slot, false, accountRealm,true);
      let listing, player;
      try {
        [listing, player] = await Promise.all([cloudListSaves(api, session.token), cloudMe(api, session.token,undefined,cardProfileOptions)]);
        if (!listing?.saves || typeof listing.saves !== 'object' || Array.isArray(listing.saves) || !player?.username ||
            player.username.toLowerCase() !== session.profileId) throw new Error('Save check unavailable.');
      } catch (err) {
        if (err.status === 401 || !session.token) {
          clearBrowserSession(); currentSession = null;
          showLogin('Please sign in again to resume your adventure.');
          return;
        }
        if (named.localTime < 0) throw new Error('Could not check your saved game. Your progress has not been changed.');
        localOnly = true;
      }
      emptyCloud = !!player && Object.keys(listing.saves).length === 0;
      let chosen = player
        ? pickPlayerSave(savedDevice, session.profileId, listing.saves, session.slot, player.singlePlayer === true, accountRealm,true)
        : named;
      currentSession = {...session, accountRealm, slot:chosen.slot, isGm:player?.isGm===true};
      if(player?.ownerMonitor===true&&currentSession.isGm)ownerMonitorSession=currentSession;
      negotiatedSaveCodec = player?.saveCodec ?? null;
      cloudConflictGuard = supportsSaveCheckpoint(player);
      cardSaveCapable=supportsCardSave(player);
      soloSaveV2=cardSaveCapable&&chosen.slot===1&&player?.soloMvpSaveProtocol===2;
      soloControlsEnabled=soloSaveV2&&player?.soloMvpProtocol===1;
      expandedTravelPacks=player?.travelPackProtocol===TRAVEL_PACK_PROTOCOL&&(cardSaveCapable||getApiBase(localStorage)==='/api');
      potionCarryV1=(soloSaveV2||cardSaveCapable&&player?.armorySaveTransport===1)&&player?.potionCarryProtocol===POTION_CARRY_PROTOCOL;
      skillRankV1=potionCarryV1&&expandedTravelPacks&&player?.skillRankSaveProtocol===SKILL_RANK_SAVE_PROTOCOL;
      gearEnchantV1=skillRankV1&&player?.gearEnchantProtocol===1;
      mixedEnchantRolls=gearEnchantV1&&player?.mixedEnchantRolls===true;
      skillRefundReaderReady=player?.skillRefundReader===1&&cloudConflictGuard&&skillRankV1;
      jobCatchUpReaderReady=player?.jobCatchUpReader===1&&cloudConflictGuard&&skillRankV1;
      tavernV1=player?.tavernProtocol===1&&cloudConflictGuard;
      fieldCardV1=gearEnchantV1&&chosen.slot===1&&player?.fieldCardSaveProtocol===1;
      fieldCardPilot=gearEnchantV1&&chosen.slot===1&&player?.fieldCardAwardsProof===true;
      gearEnchantCost=gearEnchantV1&&chosen.slot===1&&Number.isSafeInteger(player.gearEnchantCost)&&player.gearEnchantCost>0?player.gearEnchantCost:0;
      fieldEnchantDust=gearEnchantV1&&chosen.slot===1&&player.fieldEnchantDust===true;
      plainEnchantDrops=fieldEnchantDust&&player.gearEnchantPlainDrops===true;
      forgeGearCatalog=gearEnchantV1&&chosen.slot===1&&player.forgeGearCatalog===true;
      armoryGearCatalog=gearEnchantV1&&player.armoryGearCatalog===true;
      if(soloSaveV2)installSoloMvpCards(CARDS);
      liveWorldChat = player?.worldChat === true;
      socialCapabilities = {accountGuilds:player?.accountGuilds===true,accountSocial:player?.accountSocial===true,friendsBroadcast:player?.friendsBroadcast===true};
      currentKeys = chosen.keys;
      setBrowserSession(currentSession);
      writable = await acquireWriter();
      if (!writable) { failure('Your game is already open in another tab. Close that tab, then try again.'); return; }

      // Re-read after winning the same writer lock used by ordinary saves.
      const legacy=saveKeysFor(cacheProfile,chosen.slot);
      const protectedKeys=protectedCardSaveKeys(legacy);
      await overflowSaves.prime([legacy.saveKey,legacy.backupKey,protectedKeys.saveKey,protectedKeys.backupKey]).catch(()=>{});
      currentKeys=effectiveCardSaveKeys(savedDevice,legacy);
      chosen={...chosen,keys:currentKeys};
      const existingProtected=isProtectedCardSave(currentKeys);
      if(existingProtected&&!cardSaveCapable){
        if(chosen.localTime<0)throw new Error('A compatible cloud save is required. No progress was changed.');
        localOnly=true;
      }
      async function openProtectedNamespace(raw, checkpoint) {
        if(isProtectedCardSave(currentKeys))return true;
        const keys=await seedCardSaveWithOverflow(localStorage,overflowSaves,legacy,raw,{validate:decodeSave,checkpoint,held:unconfirmedExitHeld(savedDevice,legacy)});
        if(!keys)return false;
        currentKeys=keys;
        chosen={...chosen,keys,localTime:JSON.parse(raw).savedAt};
        return true;
      }
      if(!localOnly&&cardSaveCapable&&!isProtectedCardSave(currentKeys)) {
        // Revalidate the freshest ordinary checkpoint while holding the legacy
        // writer lock. A valid backup may legitimately be the freshest copy.
        const candidates=[savedDevice.getItem(legacy.saveKey),savedDevice.getItem(legacy.backupKey)].flatMap(raw=>{
          try{return [{raw,at:decodeSave(raw).savedAt}];}catch{return [];}
        }).sort((a,b)=>b.at-a.at);
        const previous=Number(savedDevice.getItem(checkpointLineageKey(legacy)))||null;
        if(candidates.length&&!await openProtectedNamespace(candidates[0].raw,previous)){
          // Continue ordinary play only through a fresh legacy read, which
          // rejects a marked cloud row. Never expose actionable rank controls.
          if(isProtectedCardSave(effectiveCardSaveKeys(savedDevice,legacy)))throw new Error('Could not verify protected browser storage.');
          cardSaveCapable=false;cardStorageBlocked=true;
        }
      }
      if(!localOnly&&cardSaveCapable&&!chosen.cloud){
        if(existingProtected||savedDevice.getItem(checkpointLineageKey(legacy))){
          // A missing/rolled-back endpoint or listing is never permission to
          // recreate a previously protected lineage at a null checkpoint.
          if(chosen.localTime<0)throw new Error('Could not verify your existing cloud save. Nothing was overwritten.');
          localOnly=true;cloudConflict=true;
        }else cardSlotEmptyConfirmed=true;
      }
      const pendingMeta=isProtectedCardSave(currentKeys)?savedDevice.getItem(cardMutationMetaKey(currentKeys)):null;
      if(pendingMeta&&(localOnly||!chosen.cloud)){
        failure('Connect to your cloud save to verify a pending change. No progress was overwritten.',true);return;
      }
      let heldLocal = !pendingMeta && unconfirmedExitHeld(savedDevice,currentKeys) && retainUnconfirmedLocal(savedDevice,currentKeys);
      if (heldLocal && !chosen.cloud) { localOnly=true;cloudConflict=true; }
      if (!localOnly && chosen.cloud) {
        try {
          const cloud = await cloudGetSave(api, session.token, chosen.slot, undefined, cardReadOptions(cardSaveCapable,cloudConflictGuard));
          if(cloudConflictGuard&&(!Number.isSafeInteger(cloud?.checkpoint)||cloud.checkpoint<=0))throw new Error('Cloud checkpoint missing.');
          const rawCloud=JSON.stringify(cloud?.envelope);
          const previousPrimary = savedDevice.getItem(currentKeys.saveKey);
          const cleanPrimary = previousPrimary === rawCloud
            || (previousPrimary === null && savedDevice.getItem(currentKeys.backupKey) === null);
          if(cardSaveCapable&&!isProtectedCardSave(currentKeys)&&!await openProtectedNamespace(rawCloud,cloud.checkpoint)){
            cardStorageBlocked=true;
            throw new Error('There is not enough browser storage to protect your cloud save.');
          }
          let recoveredIntent=false;
          if(pendingMeta){
            const remote=decodeSave(rawCloud);
            const intent=JSON.parse(pendingMeta);
            const resolution=intent.kind==='gear-enchant'?resolveForgeMutationIntent(intent,cloud.checkpoint)
              :intent.kind==='field-card-award'?resolveFieldCardRecovery(intent,cloud,{reopen:true})
              :resolveCardMutationIntent(intent,await cardMutationDigest(rawCloud),cloud.checkpoint);
            if(resolution==='unresolved'&&intent.kind==='field-card-award'&&Number.isSafeInteger(intent.expectedCheckpoint)&&cloud.checkpoint>intent.expectedCheckpoint){
              await offerFieldCardConflict(rawCloud,cloud.checkpoint,currentKeys,session,intent);
              return;
            }
            if(resolution==='unresolved')throw new Error('The pending change could not be verified.');
            if(resolution==='committed'||resolution==='committed-advanced'){
              if(intent.kind==='field-card-award'){
                const copy=await fieldRecoveryCopy(currentKeys,intent,rawCloud);
                if(copy&&!await keepFieldRecoveryCopy(copy))throw new Error('Could not keep the device checkpoint.');
              }
              // The protected cloud version holds the precise staged progress,
              // including all prior pending local changes. Keep the old device
              // bytes as a protected backup and install only the verified result.
              if(overflowSaves.hasProtectedMeta(currentKeys.saveKey)){
                const prior=savedDevice.getItem(currentKeys.saveKey);
                if(prior&&prior!==rawCloud)await overflowSaves.put(currentKeys.backupKey,protectedBackup(prior,remote.state),{held:false});
                await overflowSaves.put(currentKeys.saveKey,rawCloud,{held:false});
              }else {
                const prior=savedDevice.getItem(currentKeys.saveKey);
                if(prior&&prior!==rawCloud)try{decodeSave(prior);localStorage.setItem(currentKeys.backupKey,protectedBackup(prior,remote.state));}catch{}
                localStorage.setItem(currentKeys.saveKey,rawCloud);
              }
              if(savedDevice.getItem(currentKeys.saveKey)!==rawCloud)throw new Error('Could not verify the protected checkpoint.');
              await rememberCheckpoint(currentKeys,cloud.checkpoint);
              clearUnconfirmedExit(savedDevice,currentKeys);
              acceptedCloudState=remote.state;
              recoveredIntent=true;
            } else {
              heldLocal=unconfirmedExitHeld(savedDevice,currentKeys)&&retainUnconfirmedLocal(savedDevice,currentKeys);
            }
            await clearCardMutationIntent(currentKeys);
          }
          const fenced = cloudConflictGuard && savedDevice.getItem(checkpointLineageKey(currentKeys))===String(cloud.checkpoint);
          const retained = !recoveredIntent && heldLocal && reconcileUnconfirmedExit(savedDevice,currentKeys,rawCloud);
          if(recoveredIntent){cloudToken=cloud.checkpoint;}
          else if ((retained&&!fenced) || (cloudConflictGuard&&checkpointDiverged(savedDevice,chosen,rawCloud,cloud.checkpoint))){
            cloudConflict=true;
            localOnly=true;
          } else {
            // Compare-and-write covers a known unchanged cloud lineage. Keep
            // its unsynced local successor even if client clocks disagree.
            try {
              acceptedCloudState = retained ? decodeSave(rawCloud).state : acceptCloudCheckpoint(savedDevice, chosen, rawCloud);
            } catch (error) {
              // The server can have the only newest confirmed copy when the
              // browser is full. Load that verified copy without silently
              // falling back to a stale local checkpoint after a failed write.
              cloudMemoryLoad=cloudLoadWithoutBrowserWrite(savedDevice,currentKeys,rawCloud,error);
              acceptedCloudState=cloudMemoryLoad.remoteState;
              if(cloudMemoryLoad.divergent){cloudConflict=true;localOnly=true;}
            }
            if(cloudConflictGuard){
              cloudToken=cloud.checkpoint;
              await rememberCheckpoint(currentKeys,cloudToken);
              if (cleanPrimary && !pendingMeta && !heldLocal && !retained && !cloudMemoryLoad && !localOnly
                  && savedDevice.getItem(currentKeys.saveKey) === rawCloud
                  && savedDevice.getItem(checkpointLineageKey(currentKeys)) === String(cloudToken)) {
                cleanCloudRead = { raw: rawCloud, keys: currentKeys, checkpoint: cloudToken };
              }
            }
          }
        } catch (e) {
          if(pendingMeta){failure('Could not verify your pending card change. Reload once the cloud is reachable. No progress was overwritten.',true);return;}
          if (chosen.localTime < 0 || e?.status===428) throw new Error('Could not open your saved game safely. Your progress has not been changed.');
          localOnly = true;
        }
      }
      // Do not overwrite a remote checkpoint we failed to inspect.
      cloudWriteAllowed = !localOnly;
    } else {
      // Preview/test profiles never touch the player's account or legacy saves
      // from another origin. Keep existing fixture keys for the regression suite.
      setBrowserSession(session); currentKeys = saveKeysFor(session.profileId, session.slot);
      writable = await acquireWriter();
      if (!writable) { failure('Your game is already open in another tab. Close that tab, then try again.'); return; }
      await overflowSaves.prime([currentKeys.saveKey]).catch(()=>{});
    }
    if (currentSession.isGm && !gmEnabled) { gmEnabled = true; $('gm-button').hidden = false; }
    renderLoginLoading(loading, {percent:25, phase:'Opening your save…'});
    let loaded;
    const loadedAt = Date.now();
    try { loaded = cloudMemoryLoad ?? loadGame(savedDevice, loadedAt, currentKeys); }
    catch (err) { failure(err.message, true); return; }
    state = loaded.state;
    if(hasJobCatchUp(state)&&!jobCatchUpReady())throw new Error('A compatible cloud session is required to open earlier-job training safely. No progress was changed.');
    if(currentSession.mode==='cloud' && !localOnly && cardSaveCapable && !isProtectedCardSave(currentKeys)){
      const keys=await seedCardSaveWithOverflow(localStorage,overflowSaves,currentKeys,encodeSave(state,loadedAt),{validate:decodeSave,checkpoint:null});
      if(keys)currentKeys=keys;
      else if(isProtectedCardSave(effectiveCardSaveKeys(savedDevice,currentKeys)))throw new Error('Could not verify protected browser storage.');
      else {cardSaveCapable=false;cardStorageBlocked=true;}
    }
    loadCharacterAttackAudio();
    if(cloudConflict)toast('This device and the cloud have different progress. Cloud sync is paused; export your local save from Settings.');
    const unsyncedLocal = acceptedCloudState && savedProgressKey(acceptedCloudState) !== savedProgressKey(state);
    noteCloudProgress(Boolean(unsyncedLocal));
    renderLoginLoading(loading, {percent:50, phase:loaded.elapsed>0 ? 'Catching up on your adventure…' : 'Opening the expedition camp…'});
    // Start the farm worker without waiting for the character sprite library.
    // Inputs stay locked and no new checkpoint is committed until both paths
    // have succeeded. Report whichever finishes first.
    let loadingField = true, sceneryReady = false, catchup = 0;
    const fieldProgress = () => {
      if (!loadingField) return;
      const percent = 50 + (sceneryReady ? 15 : 0) + Math.floor(catchup * 30);
      const phase = catchup >= 1 ? 'Loading characters and map scenery…' : loaded.elapsed >= 2
        ? (catchup > 0 ? `Catching up on farming… ${Math.floor(catchup*100)}% replayed` : 'Catching up on your adventure…')
        : 'Opening the expedition camp…';
      renderLoginLoading(loading, {percent, phase});
    };
    try {
      const artwork = (async () => {
        const entryMap = session.mode === 'test' && MAPS[session.previewMap] ? session.previewMap : 'meadow';
        sprites = new Sprites();
        await sprites.init({firstRoster: state.characters, firstMapMonsters: state.maps[entryMap]?.monsters.map(m=>m.kind)});
        setSkillIconRoutes(sprites.index.skillIcons);
        renderer = new Renderer(canvas, sprites); Object.assign(renderer, displaySettings);
        window.__ragnaDebug = { renderer };
        renderer.mapId = entryMap;
        syncAmbientMap(renderer.mapId);
        await renderer.fieldArt.select(renderer.mapId);
        sceneryReady = true; fieldProgress();
      })();
      await Promise.all([
        settle(loaded.elapsed, {beforeApply: artwork, onProgress: fraction => { catchup = fraction; fieldProgress(); }})
          .then(() => { catchup = 1; fieldProgress(); }),
        artwork,
      ]);
    } finally { loadingField = false; }
    if (session.mode === 'test' && session.previewMap) {
      const lead = state.characters.find(c=>c.mapId===session.previewMap);
      if (lead) renderer.centerOn(lead);
    }
    ready = true;
    renderUI();
    setLoadingProgress(loading, 100);
    loading.hidden = true;
    moveMusicToLogin(false);
    void mapMusic?.showMap(renderer.mapId);
    cloudSaveGuard.enable(hasCloudProgress());
    let verifiedStartup = false;
    if (!document.hidden && cleanCloudRead && cleanCloudRead.keys === currentKeys && cleanCloudRead.checkpoint === cloudToken
        && hasCloudProgress() && cloudReady() && !cloudSaveGuard.pending && !loaded.fresh && !loaded.warning
        && loaded.elapsed < 2) {
      try {
        verifiedStartup = savedDevice.getItem(currentKeys.saveKey) === cleanCloudRead.raw
          && encodeSave(state, loaded.savedAt) === cleanCloudRead.raw;
      } catch { /* The optional optimization must not interrupt sign-in. */ }
    }
    if (document.hidden) markBackgroundCheckpoint(loadedAt);
    else if (verifiedStartup) {
      // The GET and the durable primary already confirm these exact bytes.
      // Keep the original timestamp/checkpoint rather than making a no-op PUT.
      checkpointProgress = cloudSaveGuard.revision;
      cloudSaveGuard.confirm(checkpointProgress);
      cloudCheckpointRevision = checkpointRevision;
      cloudOnlyAckRevision = -1;
      lastSave = performance.now();
      $('save-status').textContent = 'Cloud save confirmed';
    } else scheduledSave();
    if (loaded.warning) toast(loaded.warning);
    if (localOnly) toast(cloudConflict?'Saved in this browser. Cloud sync is paused to keep the two saves separate. Download a backup from Settings.':'Playing from your save on this device. Reload once your account is reachable to sync.');
    startReleasePrompt();
    startWorldChat();
    lastTime = performance.now(); requestAnimationFrame(frame);
    if (shouldShowFirstRunGuide({
      registration: session.mode==='cloud' && newRegistration && !localOnly,
      fresh: loaded.fresh, emptyCloud, dialogOpen: modal.open, pageHidden:document.hidden,
    })) showFirstRunGuide();
  } catch (err) { ready = false; failure(err.message); console.error(err); }
}

async function start() {
  // The PR link opens a disposable local profile on preview hosts, never an account slot.
  if(loginParams.get('hud-demo')==='1' && (previewHost || testLoginHost())){
    if(loginParams.get('hud-sample')==='polish'){
      const sample={...testSession(),profileId:'dec10-ui-polish-demo',previewMap:'meadow'};
      const {saveKey}=saveKeysFor(sample.profileId,sample.slot);
      if(!localStorage.getItem(saveKey)){
        const {createUiPolishPreview}=await import('./ui-polish-preview.js');
        localStorage.setItem(saveKey,encodeSave(createUiPolishPreview()));
      }
      await enterGame(sample);
      return;
    }
    const session={...testSession(),profileId:'interface-workshop-demo',previewMap:'meadow'};
    const {saveKey}=saveKeysFor(session.profileId,session.slot);
    if(!localStorage.getItem(saveKey)){
      const {createGame}=await import('./sim.js');
      const demo=createGame(23), c=demo.characters[0];
      demo.inventory.items.blue_potion=12;
      demo.inventory.zeny=40000;
      demo.inventory.items.phracon=20;
      for(const id of GEAR_SHOP.filter(id=>GEAR_ITEMS[id]?.equipLevel<=1).slice(0,4))command(demo,{type:'gear-buy',item:id});
      demo.inventory.zeny=40000;
      c.tactics.spPotionAt=0;
      c.autoBattle.enabled=false;
      command(demo,{type:'deploy',ids:[c.id],mapId:'meadow'});
      c.sp=0;
      localStorage.setItem(saveKey,encodeSave(demo));
    }
    await enterGame(session);
    if(ready&&loginParams.get('hud-landing')==='world')worldOverview();
    return;
  }
  const sample = loginParams.get('combat-sample');
  if (sample && (previewHost || testLoginHost())) {
    const { combatPlaytestSpec,buildCombatPlaytest }=await import('./combat-playtest.js');
    const spec=combatPlaytestSpec(sample);
    if (spec) {
      if(sample.startsWith('manual-field-')){
        if(!testLoginHost()){showLogin();return;}
        primeManualFieldArt();
      }
      const session={...testSession(),profileId:'combat-lab-'+sample,previewMap:spec.mapId};
      const {saveKey}=saveKeysFor(session.profileId,session.slot);
      if (!localStorage.getItem(saveKey)) localStorage.setItem(saveKey,encodeSave(buildCombatPlaytest(sample)));
      await enterGame(session); return;
    }
  }
  if (loginDemo && (loginParams.get('auth-preview') === '1' || loginParams.get('skip-login') !== '1')) { showLogin(); return; }
  if (shouldSkipLogin(location.search)) { await enterGame(testSession()); return; }
  const session = getBrowserSession();
  if (session?.mode === 'cloud' && session.token) {
    const accountRealm = accountCacheRealm(getApiBase());
    if (accountRealm !== (session.accountRealm ?? null)) {
      showLogin('Please sign in on the current account server.');
      return;
    }
    await enterGame(session);
    return;
  }
  let leaveNotice='';
  try{leaveNotice=sessionStorage.getItem(LEAVE_NOTICE_KEY)||'';sessionStorage.removeItem(LEAVE_NOTICE_KEY);}catch{}
  showLogin(leaveNotice);
}
start();

// ---- World chat ----
// World shows every channel, minus whatever the player filtered out. The other tabs show one channel.
function classifyJournal(message) {
  if (/dropped|discovered|found/i.test(message)) return 'drop';
  if (/Bought|Sold|Forged|Achievement/.test(message)) return 'trade';
  return 'system';
}
function chatFeed(tab) {
  const chat = (state.chat || []).map(m => ({ id: m.id, time: m.time, category: m.channel, from: m.from, to: m.to, text: m.text }));
  const journal = state.journal.map(e => ({ id: e.id, time: e.time, category: classifyJournal(e.message), from: null, to: null, text: e.message }));
  const lines = [...chat, ...journal].sort((a, b) => a.time - b.time || a.id - b.id);
  if (tab === 'world') return lines.filter(line => !chatUi.hidden[line.category]);
  return lines.filter(line => line.category === tab);
}
let chatKey = '', chatFilterKey = '';
function renderChat() {
  const box = $('chat');
  if (!box || !state) return;
  box.dataset.size = chatUi.size;
  box.classList.toggle('minimized', chatUi.minimized);
  $('chat-mobile-toggle').setAttribute('aria-expanded', String(!chatUi.minimized));
  const restore = $('chat-restore');
  if (restore) restore.hidden = !chatUi.minimized;
  $('chat-size').textContent = 'Size ' + chatUi.size.toUpperCase();
  $('chat-min').textContent = chatUi.minimized ? '+' : '\u2212';
  $('chat-min').setAttribute('aria-expanded', String(!chatUi.minimized));
  $('chat-min').title = chatUi.minimized ? 'Open chat' : 'Minimise chat';
  box.querySelectorAll('[data-chat-tab]').forEach(button => {
    const on = button.dataset.chatTab === chatUi.tab;
    button.setAttribute('aria-selected', String(on));
    button.tabIndex = on ? 0 : -1;
  });
  const world = chatUi.tab === 'world', friends = chatUi.tab === 'friends';
  const {offered,active} = syncAccountChat();
  const guildTab = box.querySelector('[data-chat-tab="guild"]');
  if (guildTab) guildTab.textContent = socialCapabilities.accountGuilds ? 'Guild' : 'Team';
  const localToggle = $('chat-local-toggle');
  localToggle.hidden = !offered;
  localToggle.textContent = active ? 'Local notes' : 'Back to account';
  $('chat-log').hidden = active;
  if (active) {
    $('chat-channel-status').hidden = true;
    $('chat-filters').hidden = true;
    $('chat-form').hidden = true;
    $('friend-form').hidden = true;
    chatKey = '';
    return;
  }
  $('chat-channel-status').textContent = world
    ? liveWorldChat ? worldFeed.status : 'Local log · not shared with other players'
    : offered ? 'Local notes in this save only · not sent to other players' : '';
  $('chat-channel-status').hidden = !world && !offered;
  $('chat-text').placeholder = world && liveWorldChat ? 'Send a public World message…' : 'Add a local note…';
  $('chat-send').disabled = world && liveWorldChat && sendingWorldMessage;
  $('chat-filters').hidden = !world;
  if (world) {
    const fKey = JSON.stringify(chatUi.hidden);
    if (fKey !== chatFilterKey || !$('chat-filters').children.length) {
      chatFilterKey = fKey;
      html('chat-filters', CHAT_CATEGORIES.map(([id, label]) => `<label class="chat-filter"><input type="checkbox" data-chat-filter="${id}"${chatUi.hidden[id] ? '' : ' checked=""'}>${label}</label>`).join(''));
    }
  }
  $('chat-whisper-to').hidden = chatUi.tab !== 'whisper';
  $('chat-form').hidden = friends;
  $('friend-form').hidden = !friends;
  if (friends) html('friend-list', state.friends.length ? state.friends.map(name => `<span class="friend-chip">${esc(name)}</span>`).join('') : '<span class="tiny muted">No friends yet. Friends are kept in this save.</span>');
  if (chatUi.minimized) return;
  const shared = world && liveWorldChat
    ? worldFeed.messages.map(m => ({id:m.id, category:'world', live:true, gm:m.gm, from:m.sender, text:m.text}))
    : [];
  const localLimit = world ? WORLD_SCROLLBACK-shared.length : 60;
  const feed = [...(localLimit > 0 ? chatFeed(chatUi.tab).slice(-localLimit) : []), ...shared];
  const key = [chatUi.tab, JSON.stringify(chatUi.hidden), feed.length, feed.at(-1)?.id ?? 0, world ? worldFeed.version : 0, state.friends.length].join('|');
  if (key === chatKey) return;
  chatKey = key;
  const log = $('chat-log'), nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
  html('chat-log', feed.length ? feed.map(line => {
    const label = line.category === 'world' && !line.live ? 'Local' : CHAT_LABELS[line.category] || 'System';
    const displayName = line.live && line.gm && line.from?.toLowerCase() === 'demonz' ? 'Demonz' : line.from;
    const who = displayName
      ? `<b${line.live && line.gm ? ' class="chat-gm"' : ''}>${line.live && line.gm ? '[GM] ' : ''}${esc(displayName)}</b>${line.to ? ` → ${esc(line.to)}` : ''}: `
      : '';
    const control = line.live && currentSession?.isGm
      ? ` <button type="button" class="chat-remove" data-world-remove="${line.id}" aria-label="Remove World message">Remove</button>`
      : '';
    return `<p class="chat-line cat-${line.category}"><span class="chat-tag">${label}</span>${who}${esc(line.text)}${control}</p>`;
  }).join('') : '<p class="tiny muted">Nothing here yet. Drops, whispers and news show up as they happen.</p>');
  if (nearBottom) log.scrollTop = log.scrollHeight;
}
function toggleDockChat(minimized) {
  chatUi.minimized = minimized; chatKey = ''; saveChatUi(); renderChat(); worldFeed.poll();
  if (!minimized) animatePanelOpen(document.querySelector('#chat .chat-body'), 'bottom');
}
$('chat-mobile-toggle').onclick = () => toggleDockChat(!chatUi.minimized);
$('chat').addEventListener('click', event => {
  if (event.target.closest('[data-open-account-friends]') && accountChatOffered('friends')) {showAccountFriends(); return;}
  if (event.target.closest('[data-open-account-guild]') && accountChatOffered('guild')) {showAccountGuild(); return;}
  if (event.target.closest('#chat-local-toggle') && accountChatOffered()) {
    showLocalSocial = !showLocalSocial; chatKey = ''; renderChat(); return;
  }
  const removal = event.target.closest('[data-world-remove]');
  if (removal && liveWorldChat && currentSession?.isGm) {
    const session = currentSession, id = Number(removal.dataset.worldRemove);
    showModal('Remove this World message?', `<p>This removes the message from the shared channel.</p><div class="modal-footer"><button type="button" id="confirm-world-remove" class="danger-button">Remove message</button></div>`, 'WORLD CHAT');
    $('confirm-world-remove').onclick = async () => {
      const button = $('confirm-world-remove'); if (button) button.disabled = true;
      try { await cloudWorldRemove(getApiBase(), session.token, id, worldNetwork); worldFeed.remove(id,session); closeModal(); }
      catch (error) { if (button) button.disabled = false; toast(error.message); }
    };
    return;
  }
  const tab = event.target.closest('[data-chat-tab]');
  if (tab) {
    const order = ['world', 'whisper', 'guild', 'friends'];
    const prevIdx = order.indexOf(chatUi.tab), nextIdx = order.indexOf(tab.dataset.chatTab);
    if (chatUi.tab !== tab.dataset.chatTab) showLocalSocial = false;
    chatUi.tab = tab.dataset.chatTab;
    saveChatUi(); chatKey = ''; renderChat(); worldFeed.poll();
    if (!chatUi.minimized && prevIdx !== nextIdx) animateTabChange(accountChatOffered() ? $(chatUi.tab==='guild'?'account-guild-mount':'account-social-mount') : chatUi.tab === 'friends' ? $('friend-form') : $('chat-log'), nextIdx > prevIdx ? 1 : -1);
    return;
  }
  if (event.target.closest('#chat-size')) { chatUi.size = CHAT_SIZES[(CHAT_SIZES.indexOf(chatUi.size) + 1) % CHAT_SIZES.length]; saveChatUi(); renderChat(); return; }
  if (event.target.closest('#chat-restore')) {
    toggleDockChat(false);
    return;
  }
  if (event.target.closest('#chat-min')) {
    toggleDockChat(!chatUi.minimized);
    if (chatUi.minimized && matchMedia('(max-width:680px)').matches) $('chat-mobile-toggle').focus();
  }
});
$('chat').addEventListener('change', event => {
  const filter = event.target.closest?.('[data-chat-filter]');
  if (!filter) return;
  chatUi.hidden[filter.dataset.chatFilter] = !filter.checked;
  saveChatUi(); chatKey = ''; renderChat();
});
$('chat-form').onsubmit = async event => {
  event.preventDefault();
  const input = $('chat-text'), text = input.value, target = $('chat-whisper-to').value;
  if (chatUi.tab === 'world' && liveWorldChat) {
    const session = currentSession;
    if (!session?.token || sendingWorldMessage || !text.trim()) return;
    sendingWorldMessage = true; renderChat();
    try {
      const result = await cloudWorldPost(getApiBase(), session.token, text, worldNetwork);
      if (!result?.message) throw new Error('World Chat did not confirm the message.');
      if (currentSession !== session) return;
      if (input.value === text) input.value = '';
      worldFeed.add(result.message,session);
    } catch (error) { if (currentSession === session) toast(error.message); }
    finally { if (currentSession === session) { sendingWorldMessage = false; renderChat(); } }
    return;
  }
  if (issue({ type: 'chat-send', channel: chatUi.tab, text, target }, { quiet: true })) { $('chat-text').value = ''; chatKey = ''; renderChat(); }
};
$('friend-form').onsubmit = event => {
  event.preventDefault();
  const name = $('friend-name').value;
  if (issue({ type: 'friend-add', name }, { quiet: true })) { $('friend-name').value = ''; renderChat(); }
};
