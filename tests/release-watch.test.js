import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchRelease,updatedLocation,validReleaseId} from '../src/release-watch.js';
const next = '0123456789abcdef0123456789abcdef';
test('a release is read without cache and never uses a Pages HTML fallback',async()=>{
  const response=(body,type,status=200)=>new Response(body,{status,headers:{'content-type':type}});
  let options;
  const accepted=await fetchRelease('/release.json',{fetcher:async (url,opts)=>{assert.equal(url,'/release.json');options=opts;return response(JSON.stringify({revision:next}),'application/json; charset=utf-8');}});
  assert.equal(accepted,next);
  assert.equal(options.cache,'no-store');assert.equal(options.credentials,'same-origin');
  assert.equal(await fetchRelease('/release.json',{fetcher:async()=>response('<html>not a version</html>','text/html')}),null);
  assert.equal(await fetchRelease('/release.json',{fetcher:async()=>response('{}','application/json',404)}),null);
  assert.equal(await fetchRelease('/release.json',{fetcher:async()=>response('not-json','application/json')}),null);
  assert.equal(await fetchRelease('/release.json',{fetcher:async()=>response('{"revision":"../whatever"}','application/json')}),null);
  assert.equal(await fetchRelease('/release.json',{fetcher:async()=>{throw Error('offline')}}),null);
  assert.equal(validReleaseId('__RAGNA_RELEASE__'),false);
});

test('the versioned reload stays in the same game without discarding URL context',()=>{
  const url=new URL(updatedLocation('https://ragna-t.pages.dev/?hint=world#camp',next));
  assert.equal(url.origin,'https://ragna-t.pages.dev');
  assert.equal(url.searchParams.get('hint'),'world');
  assert.equal(url.searchParams.get('build'),next);
  assert.equal(url.hash,'#camp');
  assert.throws(()=>updatedLocation(url.href,'not-a-version'));
});

test('a stalled save is bounded without cancelling the uncertain operation', async () => {
  const {waitForExitStep,exitSaveMessage}=await import('../src/release-watch.js');
  let completed;
  const inFlight=new Promise(resolve=>{completed=resolve;});
  assert.equal(await waitForExitStep(()=>inFlight,10),false);
  completed(true);
  assert.equal(await waitForExitStep(()=>inFlight,20),true);
  assert.equal(await waitForExitStep(()=>Promise.reject(new Error('fixture')),20),false);
  assert.match(exitSaveMessage({localSaved:true,reason:'conflict'}),/Saved in this browser/);
  assert.match(exitSaveMessage({reason:'local-failed'}),/did not save/);
});
