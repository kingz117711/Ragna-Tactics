// Static, repository-owned account API configuration. This external module
// is compatible with Pages' Content-Security-Policy (no inline script).
const PAGES_HOSTS = ['ragna-t.pages.dev', 'ragna-tactics.pages.dev'];
const ACCOUNTS_WORKER = 'https://ragna-tactics-api.axtonkit07.workers.dev';

export function accountApiForHost(hostname = '') {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return PAGES_HOSTS.some(page => host === page || host.endsWith('.' + page))
    ? ACCOUNTS_WORKER
    : '/api';
}
