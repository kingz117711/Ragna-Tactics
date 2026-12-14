// Closed intervals represent actual tab invisibility. Never infer a second
// interval from the time a replay, reconnect or cloud write took to finish.
export function createTabAwayClock(capMs, minimumMs = 2000) {
  const queue = [];
  let open = null, budget = capMs;
  return {
    hide(at) {
      if (open !== null) return false;
      if (!queue.length) budget = capMs;
      open = at;
      return true;
    },
    show(at) {
      if (open === null) return false;
      const end = Math.max(open, at);
      queue.push({ start: open, end });
      open = null;
      return true;
    },
    get pending() { return queue.length > 0; },
    // A save may advance to the next unpaid interval, never past it.
    get checkpoint() { return queue[0]?.start ?? open; },
    next() {
      const interval = queue[0];
      if (!interval) return null;
      const elapsed = interval.end - interval.start;
      return { interval, elapsed, ms: elapsed < minimumMs || budget < minimumMs ? 0 : Math.min(elapsed, budget) };
    },
    complete(batch) {
      if (batch.interval !== queue[0]) return false;
      budget -= batch.ms;
      queue.shift();
      return true;
    },
    reset() { queue.length = 0; open = null; budget = capMs; },
  };
}
