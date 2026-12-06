import { advance, settleOffline } from './sim.js';
import { OFFLINE_CAP } from './data.js';
import {bagPauseReason} from './bag-budget.js';
self.onmessage = ({ data }) => {
  try {
    if (data.mode === 'active-tab') {
      // Background tabs throttle animation callbacks. Continue ordinary field
      // farming on return, but suspend all boss encounters while the tab was hidden.
      const elapsed = Number.isFinite(data.elapsed) ? Math.max(0, data.elapsed) : 0;
      const seconds = Math.min(elapsed, OFFLINE_CAP);
      const started=data.state.time;
      advance(data.state, seconds, { effects: false, activeTabCatchup: true });
      const bagPaused=bagPauseReason(data.state);
      self.postMessage({ state: data.state, report: null, activeTab: true, seconds:bagPaused?Math.min(seconds,data.state.time-started):seconds, ...(bagPaused?{bagPaused}:{}), capped: elapsed > OFFLINE_CAP });
    } else {
      const report = settleOffline(data.state, data.elapsed);
      self.postMessage({ state: data.state, report });
    }
  } catch (error) { self.postMessage({ error: error.message }); }
};
