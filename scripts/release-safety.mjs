// The smoke list is intentional. Missing named tests are an error, not an
// empty grep pass. Use synthetic fixtures and the normal local app endpoints.
import {accessSync} from 'node:fs';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';

const require = createRequire(import.meta.url);
const target = process.argv[2];
const nodeTests = [
  'data', 'map-geometry', 'field-respawn', 'field-route-balance',
  'manual-skill', 'skill-targeting-origins', 'ranged-area-spells', 'ordered-skill-rebuild', 'thanatos-entry', 'thanatos-pattern',
  'bag-capacity', 'two-handed-gear', 'trade-in', 'potion-restock',
  'boss-gear-balance', 'gear-build-variety', 'gear-enchant-worker-route',
  'graduated-field-hp', 'instant-cast-threshold-candidate',
  'persistence', 'player-save', 'cloud-save-reconnect', 'cloud-save-progress',
  'challenger-tower-live-session', 'challenger-tower-crew-battle', 'tower-camera-native', 'tab-away-clock', 'cooperative-offline-replay', 'active-tab-pack-order', 'offline-worker-solo-catalog', 'cloudflare-worker',
  'tower-battle-authority', 'tower-reward-plan', 'tower-receipt', 'tower-apply-payout', 'tower-pending-gear',
  'tower-owner-runtime', 'tower-pilot-rpc', 'tower-pilot-worker', 'tower-pilot-client', 'tower-pilot-flow', 'tower-pilot-view', 'tower-pilot-account-config', 'tower-sandbox-host',
  'wardrobe', 'tavern-wardrobe-fits', 'wardrobe-picker', 'wardrobe-hidden-accessories', 'wardrobe-full-roster',
  'wardrobe-legacy-look-recovery', 'tavern-overflow-build', 'tavern-fit-note', 'tavern', 'tavern-cloud-compat', 'job-catch-up-cloud', 'auto-battle',
].map(name => `tests/${name}.test.js`);
const browserTests = [
  'release-navigation', 'wardrobe-hidden-accessory', 'wardrobe-full-roster',
  'mobile-tavern-map-dock', 'orders-tactics-release', 'tower-cloud-compare', 'tower-owner-pilot', 'tower-lobby-entry', 'tower-fullscreen', 'wardrobe-legacy-look-recovery',
  'tavern-preview-access', 'tavern-hearth', 'tavern-viewport', 'tavern-selected-idle',
  'tavern-roster-management', 'tavern-roster-app', 'nearest-chase',
  'accessory-variety', 'gear-stat-deltas', 'login-on-demand-art', 'ninja-targeting',
].map(name => `tests/browser/${name}.spec.js`);
const files = target === 'unit' ? nodeTests : target === 'browser' ? browserTests : null;
if (!files) throw new Error('Usage: node scripts/release-safety.mjs [unit|browser]');
for (const file of files) accessSync(file);

const args = target === 'unit'
  ? ['--test', ...files, 'tests/thanatos-party-recovery.test.mjs']
  : [require.resolve('@playwright/test/cli'), 'test', '--workers=1', ...files, ...process.argv.slice(3)];
const result = spawnSync(process.execPath, args, {stdio: 'inherit', env: process.env});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
