import test from 'node:test';
import {strict as a} from 'node:assert';
import {readFileSync} from 'node:fs';
import {RETREAT_CAST_SECONDS} from '../src/sim.js';
test('manual Retreat help agrees with its base cast duration',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const button=html.match(/<button\b[^>]*data-action="retreat"[^>]*>/)?.[0];
 a.ok(button);
 a.ok(button.includes(`Base cast: ${RETREAT_CAST_SECONDS} seconds to return to camp`));
 a.ok(button.includes('movement cancels'));
});
