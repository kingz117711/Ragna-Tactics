// The roster must be drawn from genuine client art: every job needs its own male and
// female body outfit, and the merchant may only stock gear that has a real item icon.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JOBS, GEAR_ITEMS, GEAR_SHOP, gearIconPath } from '../src/data.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const assets = join(root, 'public', 'assets');
const index = JSON.parse(readFileSync(join(assets, 'index.json'), 'utf8'));

test('every job resolves to its own native body sprite', () => {
  const missing = [];
  for (const [id, job] of Object.entries(JOBS)) {
    for (const sex of ['m', 'f']) {
      const key = `base-${job.native}-${sex}`;
      const shipped = index.wardrobe[key];
      const extra = index.classWardrobe?.[key];
      const entry = shipped || extra;
      if (!entry) { missing.push(key); continue; }
      // The pack directory differs: shipped outfits live in wardrobe/, additions in classes/.
      for (const field of ['meta', 'image']) {
        const folder = extra && !shipped ? join(assets, 'wardrobe', 'classes') : join(assets, 'wardrobe');
        if (!existsSync(join(folder, entry[field]))) missing.push(`${key}/${entry[field]}`);
      }
    }
  }
  assert.deepEqual(missing, [], 'every class has both genders of native sprite art on disk');
  const shipped = new Set(Object.keys(index.wardrobe).filter(key => key.startsWith('base-')));
  const expected = Object.values(JOBS).flatMap(job => ['m', 'f'].map(sex => `base-${job.native}-${sex}`))
    .filter(key => !shipped.has(key));
  const bodies = Object.keys(index.classWardrobe || {}).filter(key => key.startsWith('base-'));
  assert.deepEqual(bodies.sort(), expected.sort(), 'the class pack covers exactly the jobs the shipped wardrobe does not');
});

test('native weapon overlays contain attack routes and match their body motions', async () => {
  const { attackRoute } = await import('../src/sprites.js');
  const pack = index.classWardrobe || {};
  const families = new Set(Object.keys(pack).filter(key => key.startsWith('weapon-'))
    .map(key => key.split('-').pop()));
  // Real client weapon art covers the melee, ranged and magic families; nothing here is drawn.
  for (const family of ['sword', 'twohand', 'dagger', 'spear', 'axe', 'mace', 'rod', 'staff', 'book', 'bow']) {
    assert.ok(families.has(family), `the pack carries ${family} weapon sprites`);
  }
  assert.ok(Object.keys(pack).filter(key => key.startsWith('weapon-')).length >= 60,
    'weapon overlays cover the roster, not a token sample');
  for (const [key, entry] of Object.entries(pack)) {
    if (!key.startsWith('weapon-')) continue;
    const meta = JSON.parse(readFileSync(join(assets, 'wardrobe', 'classes', entry.meta), 'utf8'));
    // Overlays carry attack motion routes only, matching how the client draws held weapons.
    const routes = Object.keys(meta.actions);
    assert.equal(routes.length, 8, `${key} has one route per direction`);
    assert.ok(routes.every(route => /^(fist|thrust|swing|aimed)\d$/.test(route)),
      `${key} holds only attack-motion routes`);
    const [, job, sex, family] = key.split('-');
    const bodyEntry = pack[`base-${job}-${sex}`];
    const body = { metadata:JSON.parse(readFileSync(join(assets, 'wardrobe', 'classes', bodyEntry.meta), 'utf8')) };
    for (let direction = 0; direction < 8; direction++) {
      const route = attackRoute(body, 'attack', direction, null, family, entry.motion);
      assert.ok(meta.actions[route], `${key} has matching overlay for ${route}`);
      assert.equal(meta.actions[route].frames.length, body.metadata.actions[route].frames.length, `${key}/${route} frame count`);
      assert.equal(meta.actions[route].delay, body.metadata.actions[route].delay, `${key}/${route} native cadence`);
    }
  }
});

test('restored native non-default weapon motions really draw pixels', () => {
  const pack = index.classWardrobe;
  for (const key of ['weapon-4058-f-axe', 'weapon-4058-m-axe', 'weapon-16-m-rod', 'weapon-4211-m-dagger']) {
    const entry = pack[key];
    assert.equal(entry?.motion, 'aimed', key);
    const meta = JSON.parse(readFileSync(join(assets, 'wardrobe', 'classes', entry.meta), 'utf8'));
    assert.ok(Object.values(meta.actions).some(action=>action.frames.some(i=>meta.poses[i].length)), key);
  }
});

test('the class pack is indexed and every listed file exists', () => {
  const pack = index.classWardrobe || {};
  assert.ok(Object.keys(pack).length >= 80, 'the class pack carries every missing outfit');
  for (const [key, entry] of Object.entries(pack)) {
    assert.match(entry.meta, /^poses-[a-f0-9]{20}\.json$/, key);
    assert.match(entry.image, /^atlas-[a-f0-9]{20}\.png$/, key);
    assert.ok(existsSync(join(assets, 'wardrobe', 'classes', entry.meta)), key);
    assert.ok(existsSync(join(assets, 'wardrobe', 'classes', entry.image)), key);
  }
});

test('the merchant only stocks gear with a genuine item icon', () => {
  assert.ok(GEAR_SHOP.length >= 100, 'the merchant has a real catalog, not a token selection');
  for (const key of GEAR_SHOP) {
    const item = GEAR_ITEMS[key];
    assert.ok(item, `${key} is a known item`);
    const icon = gearIconPath(item);
    assert.match(icon, /^\/assets\/equipment-icons\/\d+\.png$/, key);
    assert.ok(existsSync(join(assets, 'equipment-icons', icon.split('/').pop())), `${key} has its icon on disk`);
    assert.ok((item.buy || 0) > 0, `${key} has a shop value`);
  }
  const slots = new Set(GEAR_SHOP.map(key => GEAR_ITEMS[key].slot));
  assert.ok(slots.size >= 6, 'the stock spans the equipment slots');
});

test('idle and walking sprite clocks loop beyond an attack action', async () => {
  const { animationElapsedMs, ZOOM_MIN } = await import('../src/renderer.js');
  assert.equal(animationElapsedMs('idle', 5000, 900), 5000);
  assert.equal(animationElapsedMs('walk', 5000, 900), 5000);
  assert.equal(animationElapsedMs('attack', 5000, 900), 900);
  assert.equal(ZOOM_MIN, 0.2);
});


test('expanded idle bodies do not cycle detached head poses', async () => {
  const { Sprites } = await import('../src/sprites.js');
  const sprites = new Sprites();
  for (const [key, entry] of Object.entries(index.classWardrobe)) {
    if (!key.startsWith('base-')) continue;
    const meta = JSON.parse(readFileSync(join(assets, 'wardrobe', 'classes', entry.meta), 'utf8'));
    meta.poses = meta.poses.map(pose => pose.map(i => meta.layers[i]));
    sprites.assets.set(key, { metadata: meta, atlas: {} });
  }
  sprites.index = index;
  let selected;
  sprites.heroFrame = (_job, _sex, _route, _body, _hair, bodyIndex) => {
    selected = bodyIndex; return { canvas: {}, left: 0, top: 0 };
  };
  const ctx = { save() {}, scale() {}, drawImage() {}, restore() {} };
  for (const [name, job] of Object.entries(JOBS)) for (const sex of ['m', 'f']) {
    const body = sprites.assets.get(`base-${job.native}-${sex}`);
    if (!body) continue;
    for (let direction = 0; direction < 8; direction++) {
      const expected = body.metadata.actions[`idle${direction}`].frames[0];
      sprites.hero(ctx, { job:name, sex, direction }, 250, 'idle', direction);
      assert.equal(selected, expected, `${name}/${sex}/${direction} stays attached`);
    }
  }
});

test('native weapon selection loads fallback art and follows its matching motion', async () => {
  const { Sprites, attackRoute } = await import('../src/sprites.js');
  const sprites = new Sprites();
  sprites.weaponRecords = new Map([['weapon-14-m-axe', {}], ['weapon-14-m-sword', {}]]);
  let requested;
  sprites.weapon = async (job, sex, family) => { requested = [job, sex, family]; };
  const c = { job:'crusader', sex:'m', gear:{ weapon:{itemId:'gungnir_1413'} } };
  assert.equal(sprites.weaponChoice(c, 14), 'axe');
  assert.equal(sprites.heldFamily(c, 14), null);
  assert.deepEqual(requested, [14, 'm', 'axe']);
  const body = { metadata:{ actions:{ swing0:{}, aimed0:{}, fist0:{} } } };
  assert.equal(attackRoute(body, 'attack', 0, 'Spear', 'axe'), 'swing0');
  assert.equal(attackRoute(body, 'attack', 0, null, null), 'fist0');
  assert.equal(sprites.weaponChoice({ job:'crusader', sex:'m', gear:{} }, 14), 'sword');
});

test('attacks use unscaled native timing and non-looping monster frames', async () => {
  const { animationElapsedMs } = await import('../src/renderer.js');
  const { Sprites } = await import('../src/sprites.js');
  assert.equal(animationElapsedMs('attack', 150, 900), 150);
  assert.equal(animationElapsedMs('attack', 1000, 900), 900);
  const sprites = new Sprites();
  const frames = [{x:0,y:0,width:1,height:1,left:0,top:0},{x:1,y:0,width:1,height:1,left:0,top:0}];
  const action = {frames:[0,1], delays:[100,200], delayMs:100, duration:300};
  sprites.index = {monsters:{ '1002':{actions:Array(24).fill(action),frames} }};
  sprites.assets.set('mob-1002', {record:sprites.index.monsters['1002'],atlas:{}});
  const drawn = [];
  const ctx = {save(){},restore(){},drawImage(_atlas, x){drawn.push(x);}};
  const mob = {kind:'poring',stance:'attack',direction:0};
  assert.equal(sprites.monsterAttackMs(mob), 300);
  sprites.monster(ctx, mob, 50); sprites.monster(ctx, mob, 150); sprites.monster(ctx, mob, 500);
  assert.deepEqual(drawn, [0,1,1]);
});


test('native recovery finishes when stationary and cancels for movement or a new swing', async () => {
  const { animationState } = await import('../src/renderer.js');
  let unit = { stance:'attack', attackFlash:0.3, attackSwing:1 };
  let a = animationState(null, unit, 10, 900, true);
  assert.equal(a.swungAt, 10);
  unit = { ...unit, stance:'idle', attackFlash:0 };
  a = animationState(a, unit, 10.4, 900, true);
  assert.equal(a.drawStance, 'attack');
  const again = animationState(a, {...unit, stance:'attack', attackSwing:2, attackFlash:0.3}, 10.5, 900, true);
  assert.equal(again.swungAt, 10.5);
  assert.equal(animationState(a, unit, 10.91, 900, true).drawStance, 'idle');
  const walk = animationState(a, {...unit, stance:'walk'}, 10.5, 900, true);
  assert.equal(walk.drawStance, 'walk');
  assert.equal(animationState(walk, unit, 10.6, 900, true).drawStance, 'idle');
  assert.equal(animationState(a, {...unit, order:'move'}, 10.5, 900, true).drawStance, 'idle');
});

test('every job and sex has all eight authentic native fallen action directions', () => {
  const catalog=JSON.parse(readFileSync(join(assets,'fallen','catalog.json'),'utf8'));
  assert.equal(catalog.sourceAction,64);
  for(const job of Object.values(JOBS)) for(const sex of ['m','f']) {
    const key=`base-${job.native}-${sex}`, entry=catalog.assets[key];
    assert.ok(entry,`missing fallen sprite ${key}`);
    assert.ok(existsSync(join(assets,'fallen',entry.image)));
    const meta=JSON.parse(readFileSync(join(assets,'fallen',entry.meta),'utf8'));
    assert.equal(meta.headBaked,true);
    for(let dir=0;dir<8;dir++) assert.equal(meta.actions[`dead${dir}`]?.frames.length,1,`${key} dir ${dir}`);
  }
});


test('Soul Linker omits the misaligned borrowed weapon but keeps both original bodies', async () => {
  const { Sprites } = await import('../src/sprites.js');
  const sprites=new Sprites();
  sprites.setWardrobeIndex(index);
  for(const sex of ['m','f']){
    assert.ok(index.classWardrobe[`base-4049-${sex}`]);
    assert.equal(index.classWardrobe[`weapon-4049-${sex}-mace`],undefined);
    assert.equal(sprites.weaponChoice({job:'soulLinker',sex},4049),null);
  }
});


test('Guillotine Cross defaults to visible original dual katars, not dagger fallback', async () => {
  const { Sprites } = await import('../src/sprites.js');
  const sprites=new Sprites();
  sprites.setWardrobeIndex(index);
  for(const sex of ['m','f']){
    const key=`weapon-4059-${sex}-katar`;
    assert.equal(sprites.weaponChoice({job:'guillotineCross',sex},4059),'katar');
    const route=index.classWardrobe[key];
    assert.equal(route.motion,'aimed');
    const meta=JSON.parse(readFileSync(join(assets,'wardrobe','classes',route.meta),'utf8'));
    assert.ok(Object.values(meta.actions).every(action=>action.frames.some(i=>meta.poses[i].length)));
  }
});
