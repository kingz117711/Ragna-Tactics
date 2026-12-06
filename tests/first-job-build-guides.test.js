import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {JOBS} from '../src/data.js';
import {buildsFor,buildCards} from '../src/skills-ui.js';
import {playerBuildGuide,learnedBuildPreset} from '../src/build-guides.js';
import {createGame,command} from '../src/sim.js';

test('every displayed starter plan trains legally on its own job at the live job cap',()=>{
  let guides=0, jobs=0;
  for(const [job,{jobLevelCap}] of Object.entries(JOBS)){
    const builds=buildsFor(job); if(builds.length)jobs++;
    for(const build of builds){
      const guide=playerBuildGuide(job,build);
      assert.ok(guide,job+'/'+build.id);
      const s=createGame(901), c=s.characters[0];
      Object.assign(c,{job,jobLevel:jobLevelCap,level:150,skills:{},activeSkills:[],activeSkill:null,autoBuffs:[]});
      for(const {id,rank} of guide.training)for(let i=0;i<rank;i++){
        const status=command(s,{type:'skill-learn',ids:[c.id],skillId:id});
        assert.equal(status,null,`${job}/${build.id} cannot train ${id} ${i+1}: ${status}`);
      }
      const preset=learnedBuildPreset(c,build);
      assert.equal(preset.active.length,guide.rotation.length);
      assert.equal(preset.buffs.length,guide.buffs.length);
      guides++;
    }
  }
  assert.equal(jobs,57);
  assert.equal(guides,217);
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
