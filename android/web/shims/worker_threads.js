module.exports = { workerData: { dir: '/library' }, parentPort: { postMessage: m => self.postMessage(m), on: (t, f) => { globalThis.__api = f; } } };
