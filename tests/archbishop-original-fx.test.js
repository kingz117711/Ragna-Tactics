import test from 'node:test';
import assert from 'node:assert/strict';
import {ARCHBISHOP_ART,archbishopFieldKind,archbishopStatusFrame,keyOratioBlack} from '../src/archbishop-original-fx.js';
test('Oratio uses its original casting glyph only while the target is marked',()=>{
 assert.equal(archbishopFieldKind('ab_oratio'),'oratio');
 assert.match(ARCHBISHOP_ART.oratio.url,/oratio-circle\.png$/);
 assert.equal(archbishopStatusFrame('oratio',0,4,-90),null);
 assert.equal(archbishopStatusFrame('oratio',2,4,-90).angle,2.2);
 assert.equal(archbishopStatusFrame('oratio',2,4,-90,true).angle,0);
});
test('Renovatio beam fades after the client-capture window without altering its heal duration',()=>{
 assert.equal(archbishopFieldKind('ab_renovatio'),'renovatio');
 assert.equal(archbishopFieldKind('praefatio'),null);
 assert.match(ARCHBISHOP_ART.renovatio.url,/renovatio-beam\.png$/);
 const normal=archbishopStatusFrame('renovatio',9,4,-90);
 const reduced=archbishopStatusFrame('renovatio',9,4,-90,true);
 assert.ok(normal.opacity>reduced.opacity);
 assert.ok(normal.angle<0);
 assert.equal(archbishopStatusFrame('renovatio',6.7,4,-90),null);
 assert.equal(archbishopStatusFrame('renovatio',0,4,-90),null);
});

test('the opaque black edge of the original texture cannot hide the terrain',()=>{
 const rgba=new Uint8ClampedArray([0,0,0,255,40,50,127,255,200,234,255,255]);
 keyOratioBlack(rgba);
 assert.deepEqual([rgba[3],rgba[7],rgba[11]],[0,127,255]);
 assert.deepEqual([...rgba.slice(8,11)],[82,255,212]);
});
