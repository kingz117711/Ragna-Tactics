import {JOBS} from './data.js';
import {buildCards,buildsFor} from './skills-ui.js';
import {playerBuildGuide} from './build-guides.js';

const picker=document.querySelector('#build-guide-job');
const results=document.querySelector('#build-guide-results');
const keys=Object.keys(JOBS).filter(id=>buildsFor(id).some(b=>playerBuildGuide(id,b)));
for(const id of keys.sort((a,b)=>JOBS[a].name.localeCompare(JOBS[b].name)))
  picker.add(new Option(JOBS[id].name,id));
const selected=new URL(location.href).searchParams.get('job');
picker.value=keys.includes(selected)?selected:'archBishop';
function show() {
  results.innerHTML=buildCards(picker.value);
  const url=new URL(location.href);
  url.searchParams.set('job',picker.value);
  history.replaceState(null,'',url);
}
picker.addEventListener('change',show);
show();
