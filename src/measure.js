// Ask the background worker to measure some drills.
export function measure(setups) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./drill-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      worker.terminate();
      resolve(data);
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || 'The drills stopped working. Refresh the page to try again.'));
    };
    worker.postMessage(setups);
  });
}
