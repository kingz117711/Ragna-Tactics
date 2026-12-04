// The live feed is memory-only. Local notes and loot logs remain in the save.
export const WORLD_SCROLLBACK = 50;
export const WORLD_MAX_AGE_MS = 86_400_000;
export const WORLD_POLL_MS = 6_000;
export function mergeWorldMessages(current, received, replace = false) {
  if (!Array.isArray(received)) throw new Error('World Chat sent an invalid reply.');
  const messages = new Map((replace ? [] : current).map(message => [message.id,message]));
  for (const message of received) {
    if (!Number.isSafeInteger(message?.id) || message.id <= 0 ||
        typeof message.sender !== 'string' || typeof message.text !== 'string' ||
        !Number.isFinite(message.sentAt)) continue;
    messages.set(message.id, {id:message.id, sender:message.sender, text:message.text, sentAt:message.sentAt, gm:message.gm===true});
  }
  return [...messages.values()].sort((a,b)=>a.id-b.id).slice(-WORLD_SCROLLBACK);
}

export function createWorldFeed({getContext, read, changed, now = () => Date.now()}) {
  let messages = [], version = 0, active = null, lastRead = -Infinity, lastFull = -Infinity;
  let error = false, loaded = false, flight = null, postedDuringRead = [];
  const emit = () => {version++; changed();};
  function setMessages(next) {
    if (JSON.stringify(next) !== JSON.stringify(messages)) {messages = next; emit();}
  }
  function reset() {
    active = null; flight = null; messages = []; postedDuringRead = []; error = false; loaded = false;
    lastRead = lastFull = -Infinity; version++;
  }
  async function poll(force = false) {
    const ctx = getContext();
    if (!ctx?.visible) return;
    setMessages(messages.filter(message=>message.sentAt > now()-WORLD_MAX_AGE_MS));
    if (flight || (!force && now() - lastRead < WORLD_POLL_MS)) return;
    const actor = ctx.session;
    if (active && actor !== active) reset();
    active = actor;
    lastRead = now();
    const full = now() - lastFull >= 60_000 || force;
    const ticket = {}; flight = ticket;
    try {
      const data = await read(ctx, full ? 0 : messages.at(-1)?.id || 0);
      if (flight !== ticket || getContext()?.session !== actor) return;
      // A POST may finish during a full GET. Its separate epoch guards the
      // already-confirmed message until the next scheduled reconciliation.
      const keepNewer = full && postedDuringRead[0] === ticket ? postedDuringRead[1] : [];
      const next = mergeWorldMessages([], data?.messages, true);
      const visible = full ? mergeWorldMessages(next,keepNewer) : mergeWorldMessages(messages,next);
      if (full) lastFull = now();
      const stateChanged = !loaded || error;
      loaded = true; error = false;
      setMessages(visible);
      if (stateChanged) emit();
    } catch {
      if (flight === ticket && getContext()?.session === actor && !error) {error = true; emit();}
    } finally {
      if (flight === ticket) flight = null;
      if (postedDuringRead[0] === ticket) postedDuringRead = [];
    }
  }
  function add(message, session) {
    if (getContext()?.session !== session) return;
    if (flight) postedDuringRead = [flight,[...(postedDuringRead[0] === flight ? postedDuringRead[1] : []),message]];
    setMessages(mergeWorldMessages(messages,[message]));
  }
  function remove(id, session) {
    if (getContext()?.session !== session) return;
    // Discard a response which may predate the confirmed moderation action.
    if (flight) {flight = null; postedDuringRead = [];}
    setMessages(messages.filter(m=>m.id!==id));
  }
  return {poll, reset, add, remove, get messages(){return messages;}, get version(){return version;},
    get status(){return error ? 'World Chat disconnected. Reconnecting…' : loaded ? 'Live · everyone signed in can read this channel' : 'Connecting to World Chat…';}};
}
