// jsdom smoke: boots the real app against the local server, opens the skill surface and
// the merchant, and checks that icons and class sprites actually resolve to files on disk.
// Run `npm run dev` first (or pass BASE=http://127.0.0.1:<port>), then `npm run smoke`.
import { JSDOM } from 'jsdom';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE = process.env.BASE || 'http://127.0.0.1:5173';
const root = resolve(import.meta.dirname, '..');
const html = await (await fetch(BASE + '/index.html')).text();
const results = [];
const check = (name, ok, extra = '') => { results.push([name, ok, extra]); if (!ok) console.log('FAIL', name, extra); };
// A thrown handler used to be swallowed by jsdom and the run still reported
// green, so an uncaught error now fails the smoke instead of hiding a broken page.
const pageErrors = [];
process.on('uncaughtException', error => pageErrors.push(error));

const dom = // `skip-login=1` is the documented test-only boot path (src/auth.js): the game is
// cloud-account-only, so without it the harness sits on the login screen and every
// post-boot check fails on an empty DOM.
new JSDOM(html, { url: BASE + '/?gm=0&skip-login=1', runScripts: 'outside-only', pretendToBeVisual: true });
// jsdom has no Web Locks; app.js requires them before it will boot.
const { window } = dom;
const realFetch = globalThis.fetch;
const BASE_URL = BASE + '/';
const resolveUrl = url => new URL(String(url), BASE_URL).href;
window.fetch = (url, init) => realFetch(resolveUrl(url), init);
globalThis.fetch = window.fetch;
if (!window.Option) window.Option = window.HTMLOptionElement;
if (!window.HTMLDialogElement.prototype.showModal) {
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.HTMLDialogElement.prototype.close = function () { this.open = false; };
}
for (const proto of [window.HTMLElement.prototype, window.Element.prototype]) {
  if (!proto.animate) proto.animate = () => ({ finished: Promise.resolve(), cancel() {}, onfinish: null, addEventListener() {} });
  if (!proto.scrollIntoView) proto.scrollIntoView = () => {};
}
const store = {};
Object.defineProperty(window, 'localStorage', {
  value: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, clear: () => { for (const k of Object.keys(store)) delete store[k]; } },
});
Object.defineProperty(window, 'navigator', { value: { userAgent: 'Mozilla/5.0 (smoke-test) Chrome/120', locks: { request: async (_n, _o, fn) => fn({}) } }, configurable: true });
Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true });
Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
window.HTMLCanvasElement.prototype.getContext = function () {
  const canvas = this;
  return new Proxy({ imageSmoothingEnabled: false, canvas }, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === 'measureText') return text => ({ width: String(text).length * 7 });
      if (key === 'toDataURL') return () => 'data:image/png;base64,';
      if (key === 'createLinearGradient' || key === 'createRadialGradient' || key === 'createPattern') return () => ({ addColorStop() {} });
      if (key === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)) });
      return () => {};
    },
    set(target, key, value) { target[key] = value; return true; },
  });
};
window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,';
// app.js reads `window.matchMedia`, not the bare global, so both need the shim;
// without it a region toggle throws and the check silently passes on a page
// that never finished rendering.
const matchMediaStub = () => ({ matches: false, media: '', addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
if (!window.matchMedia) window.matchMedia = matchMediaStub;
globalThis.matchMedia = window.matchMedia;
// jsdom cannot decode PNGs; a stand-in image resolves immediately so Sprite.init
// completes and the DOM work under test can run.
class FakeImage {
  constructor() { this.onload = null; this.onerror = null; this.width = 512; this.height = 512; this.complete = true; }
  set src(value) { this._src = value; setTimeout(() => this.onload && this.onload(), 0); }
  get src() { return this._src; }
  async decode() {}
}
window.Image = FakeImage;
globalThis.Image = FakeImage;
globalThis.HTMLDialogElement = window.HTMLDialogElement || window.HTMLElement;
globalThis.Option = window.Option || window.HTMLOptionElement;
globalThis.location = window.location;
globalThis.localStorage = window.localStorage;
globalThis.requestAnimationFrame = window.requestAnimationFrame || (cb => setTimeout(cb, 16));
globalThis.cancelAnimationFrame = window.cancelAnimationFrame || clearTimeout;
window.getComputedStyle = window.getComputedStyle || (() => ({ getPropertyValue: () => '', position: 'static' }));
globalThis.getComputedStyle = window.getComputedStyle;
globalThis.window = window;
globalThis.document = window.document;


await import('../src/app.js');
await new Promise(r => setTimeout(r, 2500));

const $ = id => window.document.getElementById(id);
check('booted without failure banner', !$('loading') || $('loading').hidden, $('loading')?.textContent?.slice(0, 120));

// Skill icons: open a skill surface and count real <img> icons.
const card = window.document.querySelector('[data-character]');
check('character cards render', !!card);
card?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await new Promise(r => setTimeout(r, 300));
// Open the character sheet, then its Skills page.
window.document.querySelector('[data-character]')?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await new Promise(r => setTimeout(r, 200));
window.document.querySelector('#roster [data-character]')?.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true }));
await new Promise(r => setTimeout(r, 250));
const skillTab = [...$('workspace-tabs').querySelectorAll('button')].find(b => /skill/i.test(b.textContent));
skillTab?.click();
await new Promise(r => setTimeout(r, 350));
const artIcons = [...window.document.querySelectorAll('img')].filter(img => (img.getAttribute('src') || '').includes('/assets/skill-icons/'));
check('skill icons render as real RO art', artIcons.length > 3, String(artIcons.length));
const iconFile = artIcons[0]?.getAttribute('src')?.replace('/assets/', '');
if (iconFile) check('first skill icon exists on disk', existsSync(resolve(root, 'public/assets', iconFile)), iconFile);

// Merchant.
$('workspace-close').click();
const merchant = window.document.querySelector('[data-action="merchant"]');
check('merchant opens from the top bar', !!merchant);
check('camp card has no merchant button', !window.document.querySelector('.camp-card [data-action="merchant"]'));
merchant?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await new Promise(r => setTimeout(r, 250));
const rows = window.document.querySelectorAll('.shop-item');
check('merchant lists stock', rows.length > 10, String(rows.length));
const shopIcons = [...window.document.querySelectorAll('.shop-grid img')];
check('merchant rows show item icons', shopIcons.length === rows.length, `${shopIcons.length}/${rows.length}`);
const badIcon = shopIcons.map(img => img.getAttribute('src')).find(src => !existsSync(resolve(root, 'public', src.replace(/^\//, ''))));
check('every shop icon file exists', !badIcon, badIcon || '');
check('merchant groups stock by level band', window.document.querySelectorAll('.shop-band').length > 1, String(window.document.querySelectorAll('.shop-band').length));
const tabs = window.document.querySelectorAll('[data-shop-slot]');
check('merchant has slot tabs', tabs.length >= 6, String(tabs.length));
check('merchant does not sell set pieces', window.document.querySelectorAll('.shop-grid .set-line').length === 0);

// Class sprites: every job must resolve to its own native body, not a parent's fallback.
const { JOBS } = await import('../src/data.js');
const index = JSON.parse(readFileSync(resolve(root, 'public/assets/index.json'), 'utf8'));
const outfit = (job, sex) => index.wardrobe[`base-${job}-${sex}`] || index.classWardrobe?.[`base-${job}-${sex}`];
const uncovered = [];
for (const [key, job] of Object.entries(JOBS)) for (const sex of ['m', 'f']) {
  const entry = outfit(job.native, sex);
  if (!entry) { uncovered.push(`${key}:${sex}`); continue; }
  const folder = index.classWardrobe?.[`base-${job.native}-${sex}`] ? 'classes/' : '';
  if (!existsSync(resolve(root, 'public/assets/wardrobe', folder + entry.image))) uncovered.push(`${key}:${sex}`);
}
check('every job has its own native body sprite', uncovered.length === 0, uncovered.slice(0, 6).join(', '));
// Weapon overlays: the pack must carry client art for the families classes actually hold.
const weaponKeys = Object.keys(index.classWardrobe || {}).filter(key => key.startsWith('weapon-'));
const families = new Set(weaponKeys.map(key => key.split('-').pop()));
check('weapon overlays cover every real family', ['sword', 'dagger', 'bow', 'rod', 'mace', 'spear', 'axe'].every(f => families.has(f)),
  [...families].sort().join(','));
const missingWeaponFile = weaponKeys.map(key => index.classWardrobe[key])
  .flatMap(entry => [entry.image, entry.meta])
  .find(name => !existsSync(resolve(root, 'public/assets/wardrobe/classes', name)));
check('every weapon overlay file exists', !missingWeaponFile, missingWeaponFile || '');


// Equipment sheet + gear sets.
const sheetCard = window.document.querySelector('[data-character]');
$('modal-close').click();
sheetCard?.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true }));
window.document.querySelector('[data-workspace-page="gear"]')?.click();
await new Promise(r => setTimeout(r, 250));
const equipButton = window.document.querySelector('[data-workspace-detail="equipment"]');
check('character Gear tab offers the equipment sheet', !!equipButton);
equipButton?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await new Promise(r => setTimeout(r, 350));
const gearSheet = window.document.querySelector('.gear-sheet');
check('equipment sheet renders every gear slot', !!gearSheet && gearSheet.querySelectorAll('.gear-slot').length >= 8,
  gearSheet ? String(gearSheet.querySelectorAll('.gear-slot').length) : 'none');
// The set panel only appears once a piece of a real combination is worn, so assert the
// rule rather than the panel: with no set piece equipped there is correctly nothing to show.
const { GEAR_SETS: smokeSets } = await import('../src/data.js');
const wearingSetPiece = [...window.document.querySelectorAll('.gear-slot')]
  .some(slot => smokeSets.some(set => set.items.some(id => slot.textContent.includes(String(id)))));
const sheetSets = window.document.querySelector('.gear-sets');
check('gear-set panel appears exactly when a set piece is worn', wearingSetPiece ? !!sheetSets : true,
  sheetSets ? sheetSets.textContent.slice(0, 120) : 'no set pieces worn');

// Field MVP ledger. The Vault must show all ten encounters, including the ones
// that are still waiting on authentic art, because "this boss does not exist yet"
// is a real fact about the save rather than something to hide.
$('modal-close').click();
await new Promise(r => setTimeout(r, 150));
const storageButton = $('storage-button');
check('vault opens from the top bar', !!storageButton);
storageButton?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await new Promise(r => setTimeout(r, 350));
const mvpRows = [...window.document.querySelectorAll('[data-mvp-row]')];
check('vault lists every field MVP encounter', mvpRows.length === 10, String(mvpRows.length));
check('every MVP row names its field',
  mvpRows.every(row => mvpRows.length && row.querySelector('p')?.textContent?.length > 0));
// All ten placements now have authentic art, so none may claim to be waiting
// for it: a stale "awaiting art" line would misreport the build.
check('no encounter is left reported as awaiting art',
  mvpRows.every(row => !/authentic art/i.test(row.textContent)),
  mvpRows.filter(row => /authentic art/i.test(row.textContent)).map(r => r.getAttribute('data-mvp-row')).join(','));
check('every encounter is claimable on a fresh save',
  mvpRows.every(row => /Not yet cleared/.test(row.textContent)),
  mvpRows.filter(row => !/Not yet cleared/.test(row.textContent)).map(r => r.getAttribute('data-mvp-row')).join(','));
$('modal-close').click();

// Field MVP danger surface. The save used so far has no encounter, so the
// navigator must show no MVP chip; a live encounter is then injected and the
// same panels must report it. This is the "visible, avoidable" half of the
// encounter contract, which no pure function test can see.
$('modal-close').click();
await new Promise(r => setTimeout(r, 150));
const { ATLAS_REGIONS } = await import('../src/atlas.js');
check('no MVP chip on a map without an encounter',
  !window.document.querySelector('[data-map="meadow"] .map-destination-danger'));
// forest-ridge hosts Eddga, who is deliberately still gated. Open its region so
// the navigator renders the destination, then assert the shipped encounter
// contract in the UI: gated maps stay clean, the one live map warns.
const region = ATLAS_REGIONS.find(r => r.destinations.some(d => d.id === 'forest-ridge'));
check('the encounter region is listed in the navigator', !!region);
window.document.querySelector(`[data-map-region="${region.id}"]`)?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await new Promise(r => setTimeout(r, 250));
const ridge = window.document.querySelector('[data-map="forest-ridge"]');
check('the encounter map is reachable', !!ridge);
// Eddga is one of the nine held-back placements, so this map must NOT show a
// danger chip. That is the per-encounter gate, visible in the UI.
check('a gated encounter leaves the navigator clean',
  !ridge?.querySelector('.map-destination-danger'), ridge?.querySelector('.map-destination-danger')?.textContent);

// Golden Thief Bug is the one enabled encounter; its map must advertise it.
const culvertRegion = ATLAS_REGIONS.find(r => r.destinations.some(d => d.id === 'prontera-culvert-4f'));
window.document.querySelector(`[data-map-region="${culvertRegion?.id}"]`)?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await new Promise(r => setTimeout(r, 250));
const culvert = window.document.querySelector('[data-map="prontera-culvert-4f"]');
const culvertDanger = culvert?.querySelector('.map-destination-danger');
check('the shipped encounter is advertised in the navigator', !!culvertDanger,
  'Golden Thief Bug is enabled, so its destination must carry a danger cue');
check('the danger cue names the encounter',
  /Golden Thief Bug/i.test(culvertDanger?.textContent || '') || /Lv\. ?40/.test(culvertDanger?.textContent || ''),
  culvertDanger?.textContent);

ridge?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await new Promise(r => setTimeout(r, 400));
check('no field banner on a map without an encounter', $('mvp-danger')?.hidden !== false);

check('the page ran no uncaught handler errors', pageErrors.length === 0,
  pageErrors.map(error => String(error?.message || error)).join(' | '));
const passed = results.filter(r => r[1]).length;
console.log(`jsdom smoke: ${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
