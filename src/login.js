// The account screen owns presentation and form validation; auth.js owns the
// API, and app.js decides how to load the account's one adventure.
import {
  cloudRegister, cloudLogin, getApiBase, validateUsername, validatePassword, validateEmail,
} from './auth.js';
import { saveKeysFor, decodeSave } from './persistence.js';

// Legacy save inspection remains available to migration/tests; there is no slot picker.
export function guildSlotSummary(storage, profileId, slot) {
  try {
    const { saveKey } = saveKeysFor(profileId, slot);
    const raw = storage?.getItem(saveKey);
    if (!raw) return null;
    const { state, savedAt } = decodeSave(raw);
    return {
      savedAt,
      zeny: state.inventory?.zeny ?? 0,
      characters: (state.characters || []).map(c => ({name:c.name, job:c.job, level:c.level})),
    };
  } catch { return null; }
}

export function poringRouteMarkup() {
  return `<div class="login-loading-route" aria-hidden="true">
    <span class="login-route-track"></span>
    <span class="login-poring-travel"><span class="login-poring-hop"><span class="login-poring"></span></span></span>
    <span class="login-route-destination"></span>
  </div>`;
}

// Percentages count completed milestones, not time remaining or bytes.
export function setLoadingProgress(root, percent) {
  const meter = root.querySelector('.loading-progress');
  if (!meter) return;
  meter.hidden = percent == null;
  root.querySelector('.login-loading-route')?.style.setProperty('--route-progress', `${percent ?? 0}%`);
  if (meter.hidden) return;
  meter.querySelector('progress').value = percent;
  meter.querySelector('[data-loading-percent]').textContent = `${percent}%`;
}

export function renderLoginLoading(root, {phase = 'Gathering your adventurers…', percent = null} = {}) {
  setLoadingProgress(root, percent);
  const status = root.querySelector('#loading-text');
  if (status) status.textContent = phase;
  root.hidden = false;
  root.classList.remove('loading-failed');
}

export function renderLoginScreen(root, { handlers = {}, allowTestSkip = false, preview = false, initialError = '' } = {}) {
  let mode = 'login';
  root.innerHTML = `
    <div class="login-backdrop" aria-hidden="true"></div>
    <main class="login-layout" role="dialog" aria-modal="true" aria-labelledby="login-title" tabindex="-1">
      <section class="login-hero" aria-label="Ragna Tactics">
        <p class="login-kicker login-edition"><span>RUNE-MIDGARTS</span><span>FIELD POST / 01</span></p>
        <h1 id="login-title">Ragna<span> Tactics</span></h1>
        <p class="login-tagline">A field guide to adventures<br class="login-break"> outside the city walls.</p>
        <figure class="login-map journal-portrait">
          <img src="/assets/login/field-journal.webp" width="536" height="899"
               alt="Watercolor artwork of adventurers under a golden canopy">
        </figure>
        <div class="login-margin"><span class="login-poring" aria-hidden="true"></span><span>Mind the Porings.</span></div>
      </section>
      <section class="login-card" aria-labelledby="login-form-title">
        <p class="login-kicker login-card-kicker">PRONTERA · FRONT DESK</p>
        <h2 id="login-form-title"></h2>
        <p class="login-form-intro" data-login-intro></p>
        <div class="login-tabs" role="group" aria-label="Account">
          <button type="button" data-login-tab="login" aria-pressed="true">Sign in</button>
          <button type="button" data-login-tab="register" aria-pressed="false">Register</button>
        </div>
        ${preview ? '<p class="login-preview-note" data-login-preview>Preview only. Don’t use real credentials.</p>' : ''}
        <form data-login-form novalidate></form>
        ${allowTestSkip && handlers.onSkip ? '<button class="login-test-entry" type="button" data-login-skip>Skip to game (test)</button>' : ''}
      </section>
      <div id="login-music-host"></div>
    </main>`;

  const dialog = root.querySelector('.login-layout');
  const form = root.querySelector('form');
  const tabs = [...root.querySelectorAll('[data-login-tab]')];
  const apiBase = getApiBase();
  let pending = false;
  let username = '';
  let email = '';

  function paintForm() {
    const isRegister = mode === 'register';
    root.querySelector('#login-form-title').textContent = isRegister ? 'Create your account' : 'Adventurer’s log';
    root.querySelector('[data-login-intro]').textContent = isRegister
      ? 'Enter your details to start a new adventure.'
      : 'Sign in to pick up where you left off.';
    for (const button of tabs) button.setAttribute('aria-pressed', String(button.dataset.loginTab === mode));
    form.innerHTML = `
      <label class="login-field">Username
        <input name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" ${isRegister ? 'minlength="6" aria-describedby="login-username-hint"' : ''} required>
        ${isRegister ? '<small id="login-username-hint">6–20 letters, numbers, or underscores.</small>' : ''}
      </label>
      ${isRegister ? '<label class="login-field">Email<input name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="254" required></label>' : ''}
      <div class="login-field">
        <label for="login-account-password">Password</label>
        <span class="login-password">
          <input id="login-account-password" name="password" type="password" autocomplete="${isRegister ? 'new-password' : 'current-password'}" maxlength="64" ${isRegister ? 'minlength="8" aria-describedby="login-password-hint"' : ''} required>
          <button type="button" data-login-password aria-label="Show password" aria-pressed="false">Show</button>
        </span>
        ${isRegister ? '<small id="login-password-hint">At least 8 characters.</small>' : ''}
      </div>
      ${isRegister ? '<label class="login-field">Confirm password<input name="confirm" type="password" autocomplete="new-password" minlength="8" maxlength="64" required></label>' : ''}
      <p class="login-error" data-login-error role="alert"></p>
      <button type="submit" class="login-submit">${isRegister ? 'Create account' : 'Sign in'} <span aria-hidden="true">→</span></button>`;
    form.elements.username.value = username;
    if (isRegister) form.elements.email.value = email;

    const toggle = form.querySelector('[data-login-password]');
    toggle.addEventListener('click', () => {
      const show = form.elements.password.type === 'password';
      form.elements.password.type = show ? 'text' : 'password';
      toggle.textContent = show ? 'Hide' : 'Show';
      toggle.setAttribute('aria-pressed', String(show));
      toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
  }

  for (const button of tabs) button.addEventListener('click', () => {
    if (pending || button.dataset.loginTab === mode) return;
    username = form.elements.username.value;
    email = form.elements.email?.value ?? email;
    mode = button.dataset.loginTab;
    paintForm();
  });
  root.querySelector('[data-login-skip]')?.addEventListener('click', () => handlers.onSkip());
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const elements = [...dialog.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]')]
      .filter(element=>!element.closest('[hidden]')&&element.getClientRects().length);
    if (!elements.length) return;
    const current = document.activeElement;
    if (event.shiftKey && (current === elements[0] || current === dialog)) {
      event.preventDefault();
      elements.at(-1).focus();
    } else if (!event.shiftKey && current === elements.at(-1)) {
      event.preventDefault();
      elements[0].focus();
    }
  });
  form.addEventListener('input', event => {
    event.target.removeAttribute('aria-invalid');
    form.querySelector('[data-login-error]').textContent = '';
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending) return;
    const fields = form.elements;
    const error = form.querySelector('[data-login-error]');
    const fail = (message, field) => {
      error.textContent = message;
      if (field) {
        field.setAttribute('aria-invalid', 'true');
        field.focus();
      }
    };
    error.textContent = '';
    for (const field of form.querySelectorAll('[aria-invalid]')) field.removeAttribute('aria-invalid');
    const isRegister = mode === 'register';
    username = fields.username.value.trim();
    const password = fields.password.value;
    if (isRegister) {
      email = fields.email.value.trim();
      const invalidUser = validateUsername(username);
      if (invalidUser) return fail(invalidUser, fields.username);
      const invalidEmail = validateEmail(email);
      if (invalidEmail) return fail(invalidEmail, fields.email);
      const invalidPassword = validatePassword(password);
      if (invalidPassword) return fail(invalidPassword, fields.password);
      if (fields.confirm.value !== password) return fail('Passwords do not match.', fields.confirm);
    } else {
      // Existing accounts may predate the newer registration requirements.
      if (!username) return fail('Enter your username.', fields.username);
      if (!password) return fail('Enter your password.', fields.password);
    }

    if (preview) {
      // Explicit loading demo only: never forward, persist, or send a value.
      form.reset();
      username = '';
      email = '';
      handlers.onPreviewEnter?.();
      return;
    }

    pending = true;
    const submit = form.querySelector('.login-submit');
    submit.disabled = true;
    for (const button of tabs) button.disabled = true;
    form.setAttribute('aria-busy', 'true');
    submit.textContent = isRegister ? 'Creating account…' : 'Signing in…';
    try {
      const data = isRegister
        ? await cloudRegister(apiBase, username, password, email)
        : await cloudLogin(apiBase, username, password);
      handlers.onCloudSession?.({
        username: data.username || username, token: data.token, isGm: data.isGm === true, newRegistration: isRegister,
        apiBase, ...(Number.isInteger(data.slot) ? {slot:data.slot} : {}),
      });
    } catch (err) {
      fail(err?.message || 'Could not sign in. Try again in a moment.');
    } finally {
      pending = false;
      form.removeAttribute('aria-busy');
      for (const button of tabs) button.disabled = false;
      submit.disabled = false;
      submit.textContent = isRegister ? 'Create account' : 'Sign in';
    }
  });

  paintForm();
  form.querySelector('[data-login-error]').textContent = initialError || '';
  root.hidden = false;
  dialog.focus({preventScroll:true});
}
