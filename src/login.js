// Login + guild-select screens (Prontera-Grind style flow:
// account → guild slot → game).
//
// The game is fully cloud: the login screen only offers cloud registration
// and login against the Cloudflare Worker (auth.js). There is no guest or
// device-local account. All account logic lives in auth.js; all save logic
// in persistence.js. This module only decides what to show and calls back
// into app.js via `handlers`:
//   onEnter(session)   — session already carries the chosen slot
//   onLogout()         — clear the session and return to login
import {
  cloudRegister, cloudLogin,
  cloudListSaves, cloudGetSave, probeApi, getApiBase, saveApiBase,
  validateUsername, validatePassword, profileIdFor,
} from './auth.js';
import { saveKeysFor, decodeSave, MAX_GUILD_SLOTS } from './persistence.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = ts => {
  if (!ts) return 'Never saved';
  const d = new Date(ts);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

// Peek at a slot's save without booting the game. Returns null when the
// slot is empty or unreadable (the game itself handles corrupt saves).
export function guildSlotSummary(storage, profileId, slot) {
  try {
    const { saveKey } = saveKeysFor(profileId, slot);
    const raw = storage?.getItem(saveKey);
    if (!raw) return null;
    const { state, savedAt } = decodeSave(raw);
    return {
      savedAt,
      zeny: state.inventory?.zeny ?? 0,
      characters: (state.characters || []).map(c => ({ name: c.name, job: c.job, level: c.level })),
    };
  } catch { return null; }
}

function shell(root, inner) {
  root.innerHTML = `
    <div class="login-backdrop" aria-hidden="true"></div>
    <div class="login-card" role="dialog" aria-modal="true" aria-labelledby="login-title">
      ${inner}
    </div>`;
  root.hidden = false;
}

// ---------------------------------------------------------------------------
// Login / register
// ---------------------------------------------------------------------------

export function renderLoginScreen(root, { storage, handlers = {} } = {}) {
  let tab = 'login'; // 'login' | 'register'
  let cloudOk = null; // null = unknown, true/false after probe

  function paint(message = '', isError = false) {
    shell(root, `
      <div class="login-brand">
        <span class="login-mark" aria-hidden="true">✧</span>
        <h1 id="login-title">Ragna Tactics</h1>
        <p>Your guild. Your party. Your adventure.</p>
      </div>
      <div class="login-tabs" role="tablist" aria-label="Account">
        <button type="button" role="tab" data-login-tab="login" aria-selected="${tab === 'login'}">Login</button>
        <button type="button" role="tab" data-login-tab="register" aria-selected="${tab === 'register'}">Register</button>
      </div>
      <p class="login-cloud-status" data-login-cloud-status>
        ${cloudOk === null ? 'Checking the Cloudflare account server…' : cloudOk
          ? '☁ Cloud server connected. Accounts and saves sync across devices.'
          : '☁ Cloud server not reachable — check the backend URL below.'}
      </p>
      <form data-login-form novalidate>
        <label>Username
          <input name="username" type="text" autocomplete="username" maxlength="20" required placeholder="3–20 chars">
        </label>
        <label>Password
          <input name="password" type="password" autocomplete="${tab === 'register' ? 'new-password' : 'current-password'}" maxlength="64" required placeholder="At least 4 characters">
        </label>
        ${tab === 'register' ? `<label>Confirm password
          <input name="confirm" type="password" autocomplete="new-password" maxlength="64" required>
        </label>` : ''}
        <p class="login-error" data-login-error role="alert">${esc(message)}</p>
        <button type="submit" class="primary login-submit">${tab === 'register' ? 'Create account' : 'Login'}</button>
        <details class="login-advanced">
          <summary>Backend URL (Cloudflare Worker)</summary>
          <label>API base
            <input name="apiBase" type="url" placeholder="/api or https://ragna-api.example.workers.dev" value="${esc(getApiBase(storage))}">
          </label>
          <p class="tiny muted">This is pre-filled with your deployed Worker URL. Only change it if you move the Worker to a different address — see <code>docs/CLOUDFLARE.md</code>.</p>
        </details>
      </form>
      <div class="login-actions">
        <button type="button" data-login-skip title="Skip the account gate and jump straight into the game. Testing convenience only.">Skip to game (test)</button>
      </div>
      <p class="login-foot tiny muted">Cloud accounts only — register once and your guild saves follow you to any device. Saves every minute, plus on every order and when you leave.</p>
    `);
    root.querySelectorAll('[data-login-tab]').forEach(btn => btn.addEventListener('click', () => { tab = btn.dataset.loginTab; paint(); }));
    root.querySelector('[data-login-skip]').addEventListener('click', () => handlers.onSkip?.());
    root.querySelector('[data-login-form]').addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const username = form.username.value.trim();
      const password = form.password.value;
      const apiBase = form.apiBase.value.trim() || '/api';
      saveApiBase(storage, apiBase === '/api' ? '' : apiBase);
      const fail = text => paint(text, true);
      const uErr = validateUsername(username);
      if (uErr) return fail(uErr);
      const pErr = validatePassword(password);
      if (pErr) return fail(pErr);
      if (tab === 'register' && form.confirm.value !== password) return fail('Passwords do not match.');
      const submit = form.querySelector('.login-submit');
      submit.disabled = true;
      submit.textContent = 'Please wait…';
      try {
        const data = tab === 'register'
          ? await cloudRegister(apiBase, username, password)
          : await cloudLogin(apiBase, username, password);
        handlers.onCloudSession?.({ username: data.username || username, token: data.token, isGm: data.isGm === true, apiBase });
      } catch (err) {
        fail(err?.message || 'Something went wrong. Try again.');
      }
    });
    // Probe the Worker in the background; re-paint only the status line so
    // typing is never clobbered.
    probeApi(getApiBase(storage)).then(ok => {
      cloudOk = ok;
      const status = root.querySelector('[data-login-cloud-status]');
      if (status) status.textContent = ok
        ? '☁ Cloud server connected. Accounts and saves sync across devices.'
        : '☁ Cloud server not reachable — check the backend URL below.';
    });
  }
  paint();
}

// ---------------------------------------------------------------------------
// Guild select
// ---------------------------------------------------------------------------

export function renderGuildSelect(root, { storage, session, handlers = {} } = {}) {
  const profileId = session?.profileId || profileIdFor(session?.username || 'guest');
  let cloudSaves = null; // null = unknown / not cloud

  async function paint() {
    const summaries = Array.from({ length: MAX_GUILD_SLOTS }, (_, i) => guildSlotSummary(storage, profileId, i + 1));
    shell(root, `
      <div class="login-brand">
        <span class="login-mark" aria-hidden="true">✧</span>
        <h1 id="login-title">Choose your guild</h1>
        <p>Welcome back, <strong>${esc(session?.username || 'Test')}</strong>
          ${session?.isGm ? ' · <span class="login-gm-badge">GM</span>' : ''}
          · ☁ Cloud account</p>
      </div>
      <div class="guild-slots">
        ${summaries.map((summary, i) => {
          const slot = i + 1;
          const cloud = cloudSaves?.[slot];
          return `
          <section class="guild-slot ${summary ? 'has-guild' : 'is-empty'}" aria-label="Guild slot ${slot}">
            <header><span class="eyebrow">GUILD SLOT ${slot}</span>
              ${cloud ? `<span class="guild-cloud" title="Cloud save ${fmtDate(cloud.savedAt)}">☁ ${fmtDate(cloud.savedAt)}</span>` : ''}
            </header>
            ${summary ? `
              <ul class="guild-roster">
                ${summary.characters.map(c => `<li><strong>${esc(c.name)}</strong><span>Lv. ${esc(c.level)}</span></li>`).join('')}
              </ul>
              <p class="tiny muted">${Number(summary.zeny).toLocaleString()} Zeny · Saved ${fmtDate(summary.savedAt)}</p>
              <div class="guild-slot-actions">
                <button type="button" class="primary" data-guild-enter="${slot}">Enter guild</button>
                <button type="button" data-guild-delete="${slot}">Delete</button>
              </div>` : `
              <p class="guild-empty">No guild here yet.</p>
              <div class="guild-slot-actions">
                <button type="button" class="primary" data-guild-enter="${slot}">New guild</button>
              </div>`}
          </section>`;
        }).join('')}
      </div>
      <p class="login-error" data-guild-error role="alert"></p>
      <div class="login-actions">
        <button type="button" data-guild-logout>Log out</button>
      </div>
      <p class="login-foot tiny muted">Each slot is a separate guild with its own save. Saves every minute, plus on every order and when you leave.</p>
    `);
    root.querySelectorAll('[data-guild-enter]').forEach(btn => btn.addEventListener('click', () => {
      const slot = Number(btn.dataset.guildEnter);
      handlers.onSlotChange?.(slot);
      handlers.onEnter?.({ ...session, slot });
    }));
    root.querySelectorAll('[data-guild-delete]').forEach(btn => btn.addEventListener('click', () => {
      const slot = Number(btn.dataset.guildDelete);
      if (!confirm(`Delete the guild in slot ${slot}? This cannot be undone.`)) return;
      const { saveKey, backupKey } = saveKeysFor(profileId, slot);
      try { storage.removeItem(saveKey); storage.removeItem(backupKey); } catch { /* ignore */ }
      if (session?.mode === 'cloud' && session?.token) {
        import('./auth.js').then(({ cloudDeleteSave }) => cloudDeleteSave(session.apiBase || getApiBase(storage), session.token, slot).catch(() => {}));
      }
      paint();
    }));
    root.querySelector('[data-guild-logout]').addEventListener('click', () => handlers.onLogout?.());
  }

  paint();
  if (session?.mode === 'cloud' && session?.token) {
    cloudListSaves(session.apiBase || getApiBase(storage), session.token)
      .then(data => { cloudSaves = data?.saves || {}; paint(); })
      .catch(() => { /* offline: local slot cache still shows summaries */ });
  }
}
