// GM console: a command line on top of the existing GM panel.
//
// The console is only a parser + terminal UI. Every command maps to an
// existing `command(state, { type: 'gm', action, ... })` action (see
// sim.js / gm.js), so GM effects stay validated, journaled and saved
// exactly like the panel buttons. The parser is pure and unit-tested;
// the DOM mount below is the only part that touches the document.

export const GM_COMMANDS = [
  { name: 'help', usage: 'help [command]', description: 'List commands, or show one command.' },
  { name: 'clear', usage: 'clear', description: 'Clear the console output.' },
  { name: 'whoami', usage: 'whoami', description: 'Show the signed-in account and GM status.' },
  { name: 'zeny', usage: 'zeny [amount]', description: 'Add Zeny (default 1,000,000).' },
  { name: 'level', usage: 'level <base> [jobLevel]', description: 'Set the selected adventurer\'s Base/Job levels.' },
  { name: 'maxlevel', usage: 'maxlevel', description: 'Max the selected adventurer (Base 150).', aliases: ['max-level'] },
  { name: 'maxparty', usage: 'maxparty', description: 'Max the whole roster.', aliases: ['max-party'] },
  { name: 'job', usage: 'job <classId>', description: 'Change the selected adventurer\'s class (e.g. job sniper).' },
  { name: 'skills', usage: 'skills', description: 'Learn every skill for the selected adventurer.' },
  { name: 'reset-skills', usage: 'reset-skills', description: 'Reset the selected adventurer\'s skills.' },
  { name: 'learn-everything', usage: 'learn-everything', description: 'Train every class line to max.' },
  { name: 'gear', usage: 'gear', description: 'Stock every gear piece.' },
  { name: 'cards', usage: 'cards', description: 'Add five of every card.' },
  { name: 'materials', usage: 'materials', description: 'Stock every material and ore.' },
  { name: 'potions', usage: 'potions', description: 'Give every adventurer 100 potions.' },
  { name: 'unlock', usage: 'unlock', description: 'Complete every milestone.' },
  { name: 'roster', usage: 'roster', description: 'Fill the roster to five adventurers.' },
  { name: 'heal', usage: 'heal', description: 'Full HP/SP for the selected adventurer.' },
  { name: 'heal-party', usage: 'heal-party', description: 'Full HP/SP for the whole roster.' },
  { name: 'retreat', usage: 'retreat', description: 'Return everyone to camp.', aliases: ['retreat-party'] },
  { name: 'respawn', usage: 'respawn', description: 'Repopulate the current field.' },
  { name: 'kill-field', usage: 'kill-field', description: 'Clear every monster on the current field.' },
  { name: 'boss', usage: 'boss', description: 'Record a boss clear on the current field.' },
  { name: 'fx', usage: 'fx <all|clear|effectId>', description: 'Play skill flourishes on the current field.' },
  { name: 'save', usage: 'save', description: 'Save now (local + cloud when signed in).' },
  { name: 'panel', usage: 'panel', description: 'Open the full GM panel (buttons + dropdowns).' },
  { name: 'logout', usage: 'logout', description: 'Save and return to the login screen.' },
  { name: 'hide', usage: 'hide', description: 'Hide the GM tab on this device.' },
];

const BY_NAME = new Map();
for (const cmd of GM_COMMANDS) {
  BY_NAME.set(cmd.name, cmd);
  for (const alias of cmd.aliases || []) BY_NAME.set(alias, cmd);
}

export function gmHelpText(topic = '') {
  if (topic) {
    const cmd = BY_NAME.get(String(topic).toLowerCase());
    return cmd ? `${cmd.usage} — ${cmd.description}` : `Unknown command: ${topic}. Type "help" for the full list.`;
  }
  return [
    'GM console — every command runs through the normal GM actions, so saves stay valid.',
    ...GM_COMMANDS.map(cmd => `  ${cmd.usage.padEnd(28)} ${cmd.description}`),
    'Tip: ArrowUp/ArrowDown recall history. The selected adventurer is the target for level/job/skills/heal.',
  ].join('\n');
}

// Parse one console line into { name, args } or { error }.
export function parseGmCommand(input) {
  const text = String(input || '').trim();
  if (!text) return { error: 'Type "help" for the command list.' };
  const [rawName, ...args] = text.split(/\s+/);
  const cmd = BY_NAME.get(rawName.toLowerCase());
  if (!cmd) return { error: `Unknown command: ${rawName}. Type "help" for the list.` };
  const name = cmd.name;
  if (name === 'help') return { name, args };
  if (name === 'zeny') {
    const amount = args[0] === undefined ? 1_000_000 : Number(args[0]);
    if (!Number.isFinite(amount) || amount < 0) return { error: 'Usage: zeny [amount] — amount must be a number.' };
    return { name, args: [Math.round(amount)] };
  }
  if (name === 'level') {
    const base = Number(args[0]);
    const jobLevel = args[1] === undefined ? undefined : Number(args[1]);
    if (!Number.isInteger(base) || base < 1 || base > 150) return { error: 'Usage: level <base 1-150> [jobLevel].' };
    if (jobLevel !== undefined && (!Number.isInteger(jobLevel) || jobLevel < 1 || jobLevel > 70)) return { error: 'Job level must be 1-70.' };
    return { name, args: [base, jobLevel] };
  }
  if (name === 'job') {
    if (!args[0]) return { error: 'Usage: job <classId> — e.g. job sniper. Type "panel" for the class list.' };
    return { name, args: [String(args[0]).toLowerCase()] };
  }
  if (name === 'fx') {
    if (!args[0]) return { error: 'Usage: fx <all|clear|effectId>.' };
    return { name, args: [String(args[0]).toLowerCase()] };
  }
  return { name, args };
}

// Map a parsed command to the sim GM action + extra payload. Returns null
// for console-local commands (help/clear/whoami/save/panel/logout/hide).
export function gmActionFor(parsed) {
  if (!parsed || parsed.error || !parsed.name) return null;
  const { name, args } = parsed;
  switch (name) {
    case 'zeny': return { action: 'give-zeny', extra: { amount: args[0] } };
    case 'level': return { action: 'set-levels', extra: { level: args[0], jobLevel: args[1] } };
    case 'maxlevel': return { action: 'max-level', extra: {} };
    case 'maxparty': return { action: 'max-party', extra: {} };
    case 'job': return { action: 'change-job', extra: { job: args[0] } };
    case 'skills': return { action: 'learn-all', extra: {} };
    case 'reset-skills': return { action: 'reset-skills', extra: {} };
    case 'learn-everything': return { action: 'learn-everything', extra: {} };
    case 'gear': return { action: 'gear', extra: {} };
    case 'cards': return { action: 'cards', extra: {} };
    case 'materials': return { action: 'materials', extra: {} };
    case 'potions': return { action: 'potions', extra: {} };
    case 'unlock': return { action: 'unlock', extra: {} };
    case 'roster': return { action: 'roster', extra: {} };
    case 'heal': return { action: 'heal', extra: {} };
    case 'heal-party': return { action: 'heal-party', extra: {} };
    case 'retreat': return { action: 'retreat-party', extra: {} };
    case 'respawn': return { action: 'respawn', extra: {} };
    case 'kill-field': return { action: 'kill-field', extra: {} };
    case 'boss': return { action: 'boss', extra: {} };
    case 'fx':
      if (args[0] === 'all') return { action: 'fx-all', extra: {} };
      if (args[0] === 'clear') return { action: 'fx-clear', extra: {} };
      return { action: 'fx-one', extra: { fx: args[0] } };
    default: return null;
  }
}

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Mount the console drawer into `root`. `handlers.run(parsed)` must return
// a string (or Promise<string>) to print, or null to print nothing.
// `handlers.onPanel()` opens the full panel; `handlers.onClose()` hides
// the drawer. Returns { open, close, print, isOpen }.
export function mountGmConsole(root, handlers = {}) {
  if (!root) return { open() {}, close() {}, print() {}, isOpen: () => false };
  const history = [];
  let historyIndex = -1;
  let openState = false;

  root.innerHTML = `
    <div class="gm-console-head">
      <strong>GM Console</strong>
      <span class="gm-console-hint">Type <code>help</code> · ↑/↓ history · Esc closes</span>
      <button type="button" class="gm-console-panel" data-gm-console-panel>Full panel</button>
      <button type="button" class="gm-console-close" data-gm-console-close aria-label="Close GM console">×</button>
    </div>
    <div class="gm-console-log" data-gm-console-log aria-live="polite"></div>
    <form class="gm-console-form" data-gm-console-form>
      <span aria-hidden="true">&gt;</span>
      <input data-gm-console-input type="text" autocomplete="off" spellcheck="false"
        placeholder="help, zeny 100000, level 150, job sniper, fx all…" aria-label="GM command">
      <button type="submit" class="primary">Run</button>
    </form>`;
  const log = root.querySelector('[data-gm-console-log]');
  const input = root.querySelector('[data-gm-console-input]');
  const form = root.querySelector('[data-gm-console-form]');

  function print(text, kind = '') {
    const line = document.createElement('div');
    line.className = `gm-console-line ${kind}`;
    line.textContent = String(text);
    log.append(line);
    log.scrollTop = log.scrollHeight;
    while (log.children.length > 200) log.firstChild.remove();
  }

  async function runLine(raw) {
    const line = String(raw || '').trim();
    if (!line) return;
    print(`> ${line}`, 'echo');
    history.push(line);
    historyIndex = history.length;
    const parsed = parseGmCommand(line);
    if (parsed.error) { print(parsed.error, 'error'); return; }
    if (parsed.name === 'help') { print(gmHelpText(parsed.args[0])); return; }
    if (parsed.name === 'clear') { log.innerHTML = ''; return; }
    try {
      const output = await handlers.run?.(parsed);
      if (output) print(output);
    } catch (err) {
      print(err?.message || 'Command failed.', 'error');
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const value = input.value;
    input.value = '';
    runLine(value);
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (history.length && historyIndex > 0) { historyIndex -= 1; input.value = history[historyIndex]; }
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (historyIndex < history.length) { historyIndex += 1; input.value = history[historyIndex] || ''; }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  });
  root.querySelector('[data-gm-console-close]').addEventListener('click', close);
  root.querySelector('[data-gm-console-panel]').addEventListener('click', () => handlers.onPanel?.());

  function open() {
    openState = true;
    root.hidden = false;
    if (!log.children.length) print(gmHelpText());
    input.focus();
  }
  function close() {
    openState = false;
    root.hidden = true;
  }
  root.hidden = true;
  return { open, close, print, isOpen: () => openState };
}

export { esc as gmEsc };
