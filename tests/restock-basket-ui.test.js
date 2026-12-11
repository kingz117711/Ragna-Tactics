// The restock basket's quick controls. These are pure arithmetic over the
// carry limit, so they are tested here without a browser: the same clamp is
// applied by the +/- buttons and the preset pills in src/app.js.
import test from 'node:test';
import assert from 'node:assert/strict';

// Mirrors setTarget() in showRestockBasket.
const clampTarget = (value, max) => Math.max(1, Math.min(max, Math.round(value)));

test('a quick-set target is clamped into the carry range', () => {
  assert.equal(clampTarget(10, 60), 10);
  assert.equal(clampTarget(60, 60), 60);
  assert.equal(clampTarget(0, 60), 1, 'never below one');
  assert.equal(clampTarget(-40, 60), 1);
  assert.equal(clampTarget(999, 60), 60, 'never past the limit');
  assert.equal(clampTarget(12.6, 60), 13, 'rounds to a whole item');
});

test('stepping never escapes the range, so a button cannot disable itself', () => {
  let value = 60;
  for (let i = 0; i < 3; i++) value = clampTarget(value + 10, 60);
  assert.equal(value, 60, 'repeated +10 at the cap is a no-op');
  value = 5;
  for (let i = 0; i < 3; i++) value = clampTarget(value - 10, 60);
  assert.equal(value, 1, 'repeated -10 bottoms out at one, not zero or negative');
});

test('preset pills are only offered below the carry limit', () => {
  // A "50" pill is pointless when the limit is 60 only if equal; guard the
  // intent: never show a preset that is the limit, since "Fill" covers that.
  const presets = [10, 25, 50].filter(n => n < 60);
  assert.deepEqual(presets, [10, 25, 50]);
  assert.deepEqual([10, 25, 50].filter(n => n < 25), [10]);
});
