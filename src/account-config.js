// Static, repository-owned account API configuration. This external module
// is compatible with Pages' Content-Security-Policy (no inline script).
const PAGES_HOSTS = ['ragna-t.pages.dev'];
const ACCOUNTS_WORKER = 'https://ragna-tactics-api.kingz117711.workers.dev';

export function accountApiForHost(hostname = '') {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return PAGES_HOSTS.some(page => host === page || host.endsWith('.' + page))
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
