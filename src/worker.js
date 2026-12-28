import { JOBS } from './jobs.js';
self.onmessage = e => { const { id, cmd, a } = e.data; try { self.postMessage({ id, r: JOBS[cmd](a, (p, s) => self.postMessage({ id, p, s })) }); } catch (x) { self.postMessage({ id, err: String(x && x.message || x) }); } };
