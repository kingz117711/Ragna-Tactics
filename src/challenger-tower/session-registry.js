// Runtime-only registry; not serialized. Kept independent of sim/persistence to
// avoid import cycles and allow save checkpoints to use a safe field projection.
const sessions=new WeakMap();
export const towerSessionFor=state=>sessions.get(state);
export const setTowerSession=(state,session)=>sessions.set(state,session);
export const clearTowerSession=state=>sessions.delete(state);
