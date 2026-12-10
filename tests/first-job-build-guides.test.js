import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {JOBS, learnedRank} from '../src/data.js';
import {buildsFor,buildCards} from '../src/skills-ui.js';
import {trainingSelectionForCard} from '../src/skill-build-cards.js';
import {playerBuildGuide} from '../src/build-guides.js';
import {createGame,command} from '../src/sim.js';
import {autoSkillPlan} from '../src/skill-training.js';

test('all displayed guides distinguish affordable training from reference ranks',()=>{
  let guides=0, jobs=0;
  for(const [job,{jobLevelCap}] of Object.entries(JOBS)){
    const builds=buildsFor(job); if(builds.length)jobs++;
    const s=createGame(901), c=s.characters[0];
    Object.assign(c,{job,jobLevel:jobLevelCap,level:150,skills:{},activeSkills:[],activeSkill:null,autoBuffs:[]});
    const document=new JSDOM(buildCards(job,c)).window.document;
    for(const [index,build] of builds.entries()){
      const guide=playerBuildGuide(job,build), selection=trainingSelectionForCard(job,build);
      assert.ok(guide,job+'/'+build.id);
      const detail=document.querySelectorAll('.build-guide-details')[index];
      assert.match(detail.textContent,/Long-term skill priorities/);
      const plan=selection?autoSkillPlan({...c,...selection}):null;
      const now=detail.querySelector('[aria-label="Train now"]');
      assert.equal(!!now,!!plan,job+'/'+build.id);
      if(selection?.skillTrainingPreset)assert.match(detail.textContent,/sets skill allocation and rotation/);
      if(plan){
        assert.match(now.textContent,new RegExp('Use '+plan.steps.length+' of '+plan.start+' available points'));
        const draft=structuredClone(s), d=draft.characters[0];Object.assign(d,selection);
        for(const id of plan.steps)assert.equal(command(draft,{type:'skill-learn',ids:[d.id],skillId:id}),null,job+'/'+build.id+'/'+id);
        for(const row of plan.rows)assert.equal(learnedRank(d,row.id),row.after);
      }
      guides++;
    }
  }
  assert.equal(jobs,57);
  assert.ok(guides>=217);
});

test('Knight shows the five Swordsman ranks before second-job skills; existing ranks count',()=>{
  const job='knight', id='knight-lancer';
  const b=buildsFor(job).find(x=>x.id===id);
  const guide=playerBuildGuide(job,b);
  assert.deepEqual(guide.foundation,{job:'Swordsman',ranks:5});
  const document=new JSDOM(buildCards(job)).window.document;
  const details=document.querySelector(`[data-build="${id}"]`).parentElement.querySelector('.build-guide-details');
  assert.match(details.textContent,/Second-job skills need 5 trained Swordsman ranks. Existing ranks count/);
  assert.equal(details.querySelectorAll('ol > li').length,guide.training.length);
});
