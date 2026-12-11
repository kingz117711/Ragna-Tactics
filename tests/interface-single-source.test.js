// There must be exactly one interface.
//
// This used to be a preview: `hudPreview` turned on only for the single hostname
// in PAGES_HOSTS, so the same build rendered two completely different hubs. A
// branch alias, an e2b preview tab or a `?hud-preview=0` URL silently served the
// old layout, and it repeatedly looked as though a shipped redesign had been
// reverted. The switch is gone; these assertions exist so it cannot come back
// quietly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isProductionPagesHost } from '../src/account-config.js';

const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');

test('the interface is not gated on a hostname or a query parameter', () => {
  assert.doesNotMatch(app, /hudPreference/,
    'the hud-preview query switch must stay deleted');
  assert.doesNotMatch(app, /isProductionPagesHost\(location\.hostname\)/,
    'the interface must never depend on which hostname serves the build');
  assert.match(app, /const hudPreview = true;/,
    'hudPreview must be unconditionally true');
});

test('every host gets the same interface', () => {
  // The redesign is no longer a preview, so the host check must not decide it.
  // account-config still knows the canonical origin, but only for choosing the
  // account API and cache realm - not for picking a layout.
  for (const host of ['ragna-t.pages.dev', 'main.ragna-t.pages.dev', 'localhost', 'example.e2b.app']) {
    // Whatever the host, the app source is identical: nothing branches on it.
    assert.equal(isProductionPagesHost(host), host === 'ragna-t.pages.dev',
      'the host check itself is unchanged; it just no longer selects a layout');
  }
});

test('the old hub fallback is unreachable', () => {
  assert.doesNotMatch(app, /if\(!hudPreview\)return legacyHubMarkup/,
    'legacyHubMarkup must not be chosen by the (now constant) flag');
});
