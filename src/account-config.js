// Static, repository-owned account API configuration. This external module
// is compatible with Pages' Content-Security-Policy (no inline script).
const PAGES_HOSTS = ['ragna-t.pages.dev'];
const TOWER_PILOT_PAGES_HOST='tower-owner-pilot.ragna-t.pages.dev';
const TOWER_PILOT_ACCOUNTS_WORKER='https://ragna-tactics-tower-pilot.kingz117711.workers.dev';
const ACCOUNTS_WORKER = 'https://ragna-tactics-api.kingz117711.workers.dev';

export function isProductionPagesHost(hostname = '') {
  return PAGES_HOSTS.includes(hostname.toLowerCase().replace(/\.$/, ''));
}

export function isTowerPilotPagesHost(hostname=''){
  return hostname.toLowerCase().replace(/\.$/,'')===TOWER_PILOT_PAGES_HOST;
}

export function accountApiForHost(hostname = '') {
  if(isTowerPilotPagesHost(hostname))return TOWER_PILOT_ACCOUNTS_WORKER;
  // Branch previews must not write draft save revisions to live accounts.
  // The canonical Pages origin keeps production auth and its cache realm.
  return isProductionPagesHost(hostname)
    ? ACCOUNTS_WORKER
    : '/api';
}


// Keep old local saves intact at account-server cutover. Development and
// isolated demo fixtures use the existing same-origin storage keys.
export function accountCacheRealm(apiBase) {
  try {
    const api = new URL(apiBase);
    return api.protocol === 'https:' ? api.origin : null;
  } catch { return null; }
}
// Dedicated hosted Tower playtest build. This branch does not deploy the production application.
