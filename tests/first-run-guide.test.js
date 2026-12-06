import test from 'node:test';
import assert from 'node:assert/strict';
import {firstRunGuide,nextFirstRunGuideStep,shouldShowFirstRunGuide} from '../src/first-run-guide.js';

test('auto-open requires a just-registered account with no saved progress',()=>{
  const first={registration:true,fresh:true,emptyCloud:true,dialogOpen:false,pageHidden:false};
  assert.equal(shouldShowFirstRunGuide(first),true);
  for(const [key,value] of Object.entries(first))
    assert.equal(shouldShowFirstRunGuide({...first,[key]:!value}),false,key);
});

test('the four pages preserve skip; Back and Next stop at the edges',()=>{
  const headings=['Choose your adventurers','Start your first hunt','Learn skills and pick a job','Save before you go'];
  for(let i=0;i<4;i++) {
    const step=firstRunGuide(i);
    assert.equal(step.heading,headings[i]);
    assert.match(step.markup,new RegExp('Step '+(i+1)+' of 4'));
    assert.match(step.markup,/data-tour-action="skip"/);
    assert.equal(nextFirstRunGuideStep(i,'back'),Math.max(0,i-1));
    assert.equal(nextFirstRunGuideStep(i,'next'),Math.min(3,i+1));
  }
  assert.match(firstRunGuide(3).markup,/data-tour-action="done"/);
});
