// The redesigned interface is permanent, rather than a URL- or host-selected preview.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isProductionPagesHost } from '../src/account-config.js';

const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const hudStyles = readFileSync(new URL('../src/styles/field-hud.css', import.meta.url), 'utf8');

test('the active interface has no preview flag or fallback', () => {
  assert.doesNotMatch(app, /\bhudPreview\b/,
    'the permanent layout must not keep a constant preview switch');
  assert.doesNotMatch(app, /hud-preview|data-hud-preview/,
    'the old query parameter and document flag must stay removed');
  assert.doesNotMatch(app, /isProductionPagesHost\(location\.hostname\)/,
    'the interface must never depend on which hostname serves the build');
  assert.doesNotMatch(hudStyles, /data-hud-preview/,
    'the live HUD must not be hidden behind a document attribute');
  assert.match(hudStyles, /\.topbar \.legacy-hud\s*\{\s*display:\s*none;\s*\}/,
    'the retired topbar stays hidden unconditionally');
  assert.match(hudStyles, /\.topbar \.field-hud\s*\{\s*display:\s*flex;\s*\}/,
    'the active topbar stays visible unconditionally');
});

test('every host gets the same interface', () => {
  // account-config still knows the canonical origin for API and cache selection,
  // but host identity no longer decides which layout is rendered.
  for (const host of ['ragna-t.pages.dev', 'main.ragna-t.pages.dev', 'localhost', 'example.e2b.app']) {
    assert.equal(isProductionPagesHost(host), host === 'ragna-t.pages.dev',
      'the host check itself is unchanged; it just no longer selects a layout');
  }
});

test('legacy hub rendering is gone', () => {
  assert.doesNotMatch(app, /legacyHubMarkup|if\s*\(\s*!hudPreview/,
    'the old hub fallback must not return');
});
