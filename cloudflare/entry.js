// Keep unit-test exports out of workerd's deployment entry point.
import worker from './worker.js';
export default worker;
