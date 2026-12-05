import {writeFileSync} from 'node:fs';
import {SKILLS} from '../src/data.js';
import {reviewSkill} from '../src/skill-review-data.js';
const rows=Object.values(SKILLS).filter(s=>s.shape!=='passive').map(s=>reviewSkill(s.id,s))
  .sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
const count=fn=>rows.filter(fn).length;
const originalArt=r=>r.visual==='native', originalSound=r=>r.audio==='native';
const customArt=r=>r.visual==='custom', customSound=r=>r.audio==='custom';
const tally={active:rows.length,originalArt:count(originalArt),originalSound:count(originalSound),
  originalBoth:count(r=>originalArt(r)&&originalSound(r)),customArt:count(customArt),customSound:count(customSound),
  customBoth:count(r=>customArt(r)&&customSound(r)),visualGap:count(r=>!originalArt(r)&&!customArt(r)),
  audioGap:count(r=>!originalSound(r)&&!customSound(r))};
const out=['# Skill FX and audio coverage','',
  `\`${tally.active}\` active skills, excluding passive upgrades and gallery-only effects. Not a claim of complete original Ragnarok extraction.`,'',
  `- Original Ragnarok: **${tally.originalArt}** visual routes, **${tally.originalSound}** sound routes, **${tally.originalBoth}** with both.`,
  `- Custom Ragna Tactics: **${tally.customArt}** visual routes, **${tally.customSound}** sound routes, **${tally.customBoth}** with both.`,
  `- Still without verified original or approved custom routes: **${tally.visualGap}** visuals and **${tally.audioGap}** sounds.`,'',
  'The class viewer is documented in [All-class skill review](SKILL-REVIEW.md). A game fallback is not original art. A missing route does not mean the original client is silent.',
  'Original routes are evidenced in the visual/audio manifests and [pinned client tables](https://github.com/MrAntares/roBrowserLegacy/tree/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB). Custom WAVs have their own manifest.',''];
for(const [name,select] of [
  ['Ragna Tactics-only skills with bespoke presentation',r=>customArt(r)||customSound(r)],
  ['Visual still unverified',r=>!originalArt(r)&&!customArt(r)],
  ['Sound still unverified',r=>!originalSound(r)&&!customSound(r)],
]) out.push('## '+name,'',...rows.filter(select).map(r=>`- ${r.name} · ${r.owner} (\`${r.id}\`)${r.note?' — '+r.note:''}`),'');
out.push('### Original-asset notes','',
  '- Rolling Cutter turns the caster through eight directions in 500ms (original EF775), with an adapted compact sweep made from verified source blades.',
  '- Full Buster uses its original oriented ACT; Chain Combo uses the verified original hit layer, not a claim of recreating the entire sequence.',
  '- No dedicated original cast WAV was verified for Comet or Cross Impact. Those routes do not get replacement sounds.',
  '- The long original Gospel, Song of Bravery, Apple of Idun and Focus Deadly tracks are represented by short disclosed excerpts.','');
if(process.argv.includes('--write'))writeFileSync(new URL('../docs/RO-FX-REMAINING.md',import.meta.url),out.join('\n'));
console.log(JSON.stringify(tally));
