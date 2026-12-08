// Theme management and GPU-composited UI motion helpers.
// Respects prefers-reduced-motion and gracefully degrades in non-visual test environments.

const reducedMotionQuery = typeof matchMedia === 'function'
  ? matchMedia('(prefers-reduced-motion: reduce)')
  : { matches: false };

export function prefersReducedMotion() {
  return Boolean(reducedMotionQuery.matches);
}

const THEME_META_COLORS = {
  dark: '#0e0e0f',
  light: '#cdd8e4',
};

export function normalizeTheme(value) {
  return value === 'light' ? 'light' : 'dark';
}

export function applyTheme(theme, { animate = false } = {}) {
  const next = normalizeTheme(theme);
  const root = document.documentElement;
  if (animate && !prefersReducedMotion()) {
    root.classList.add('theme-transitioning');
    clearTimeout(applyTheme._timer);
    applyTheme._timer = setTimeout(() => root.classList.remove('theme-transitioning'), 280);
  }
  root.dataset.theme = next;
  root.style.colorScheme = next;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_META_COLORS[next]);
  return next;
}

const activeAnimations = new WeakMap();

function cancelActive(el) {
  const running = activeAnimations.get(el);
  if (running) {
    activeAnimations.delete(el);
    try { running.cancel(); } catch { /* ignore */ }
  }
  el.classList.remove('is-closing', 'is-opening');
  el.style.pointerEvents = '';
}

function canAnimateElement(el) {
  if (!el || prefersReducedMotion() || typeof el.animate !== 'function') return false;
  // In jsdom / headless stubs, getBoundingClientRect returns 0x0 — skip async exit waits there.
  const rect = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
  return Boolean(rect && (rect.width > 0 || rect.height > 0));
}

// Smoothly open a drawer or floating panel.
export function animatePanelOpen(el, dirOrOpts = {}) {
  if (!el) return;
  const opts = typeof dirOrOpts === 'string'
    ? { axis: dirOrOpts === 'bottom' || dirOrOpts === 'top' ? 'y' : 'x', distance: dirOrOpts === 'left' || dirOrOpts === 'top' ? -22 : 22 }
    : dirOrOpts;
  const { axis = 'x', distance = 22, duration = 210 } = opts;
  const wasHidden = el.hidden || el.classList.contains('is-closing');
  cancelActive(el);
  el.hidden = false;
  if (!wasHidden || !canAnimateElement(el)) return;
  el.classList.add('is-opening');
  const fromTransform = axis === 'y'
    ? `translate3d(0, ${distance}px, 0) scale(0.985)`
    : `translate3d(${distance}px, 0, 0) scale(0.985)`;
  const anim = el.animate(
    [
      { opacity: 0, transform: fromTransform },
      { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
    ],
    { duration, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
  );
  activeAnimations.set(el, anim);
  anim.finished?.then(
    () => { if (activeAnimations.get(el) === anim) { activeAnimations.delete(el); el.classList.remove('is-opening'); } },
    () => {}
  );
}

// Smoothly close a drawer or floating panel before setting `hidden = true`.
export function animatePanelClose(el, dirOrOpts = {}, maybeOnDone) {
  const opts = typeof dirOrOpts === 'string'
    ? { axis: dirOrOpts === 'bottom' || dirOrOpts === 'top' ? 'y' : 'x', distance: dirOrOpts === 'left' || dirOrOpts === 'top' ? -18 : 18, onDone: maybeOnDone }
    : dirOrOpts;
  const { axis = 'x', distance = 18, duration = 150, onDone = maybeOnDone } = opts;
  if (!el || el.hidden) { onDone?.(); return; }
  if (el.classList.contains('is-closing')) return;
  cancelActive(el);
  if (!canAnimateElement(el)) {
    el.hidden = true;
    onDone?.();
    return;
  }
  el.classList.add('is-closing');
  el.style.pointerEvents = 'none';
  const toTransform = axis === 'y'
    ? `translate3d(0, ${distance}px, 0) scale(0.985)`
    : `translate3d(${distance}px, 0, 0) scale(0.985)`;
  const anim = el.animate(
    [
      { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      { opacity: 0, transform: toTransform },
    ],
    { duration, easing: 'cubic-bezier(0.4, 0, 1, 1)' }
  );
  activeAnimations.set(el, anim);
  const finish = () => {
    if (activeAnimations.get(el) !== anim) return;
    activeAnimations.delete(el);
    el.classList.remove('is-closing');
    el.style.pointerEvents = '';
    el.hidden = true;
    onDone?.();
  };
  if (anim.finished && typeof anim.finished.then === 'function') {
    anim.finished.then(finish, () => {});
  } else {
    finish();
  }
}

// Smoothly animate modal dialog entrance and exit.
export function animateDialogOpen(dialog) {
  if (!dialog) return;
  cancelActive(dialog);
  if (!canAnimateElement(dialog)) return;
  const mobile = window.innerWidth <= 680;
  const fromTransform = mobile ? 'translate3d(0, 26px, 0)' : 'translate3d(0, 10px, 0) scale(0.97)';
  const anim = dialog.animate(
    [
      { opacity: 0, transform: fromTransform },
      { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
    ],
    { duration: 200, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
  );
  activeAnimations.set(dialog, anim);
  anim.finished?.then(() => { if (activeAnimations.get(dialog) === anim) activeAnimations.delete(dialog); }, () => {});
}

export function animateDialogClose(dialog, closeFn) {
  if (!dialog || !dialog.open) return;
  if (dialog.classList.contains('is-closing')) return;
  cancelActive(dialog);
  if (!canAnimateElement(dialog)) {
    closeFn();
    return;
  }
  dialog.classList.add('is-closing');
  dialog.style.pointerEvents = 'none';
  const mobile = window.innerWidth <= 680;
  const toTransform = mobile ? 'translate3d(0, 22px, 0)' : 'translate3d(0, 8px, 0) scale(0.975)';
  const anim = dialog.animate(
    [
      { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      { opacity: 0, transform: toTransform },
    ],
    { duration: 135, easing: 'cubic-bezier(0.4, 0, 1, 1)' }
  );
  activeAnimations.set(dialog, anim);
  const finish = () => {
    if (activeAnimations.get(dialog) !== anim) return;
    activeAnimations.delete(dialog);
    dialog.classList.remove('is-closing');
    dialog.style.pointerEvents = '';
    closeFn();
  };
  if (anim.finished && typeof anim.finished.then === 'function') {
    anim.finished.then(finish, () => {});
  } else {
    finish();
  }
}

// Directional slide + fade when switching between UI tabs.
export function animateTabChange(pane, direction = 1) {
  if (!pane || !canAnimateElement(pane)) return;
  cancelActive(pane);
  const shift = Math.sign(direction || 1) * 8;
  const anim = pane.animate(
    [
      { opacity: 0.55, transform: `translate3d(${shift}px, 2px, 0)` },
      { opacity: 1, transform: 'translate3d(0, 0, 0)' },
    ],
    { duration: 165, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
  );
  activeAnimations.set(pane, anim);
  anim.finished?.then(() => { if (activeAnimations.get(pane) === anim) activeAnimations.delete(pane); }, () => {});
}

// A small content transition only: the scroll frame and its focus stay put.
export function animateHubSection(el, {stationary=false}={}) {
  if (!canAnimateElement(el)) return;
  cancelActive(el);
  const anim = el.animate(
    stationary?[{opacity:.85},{opacity:1}]:[{opacity:.78,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],
    {duration:135,easing:'cubic-bezier(.2,.7,.2,1)'}
  );
  activeAnimations.set(el,anim);
  anim.finished?.then(()=>{if(activeAnimations.get(el)===anim)activeAnimations.delete(el);},()=>{});
}
