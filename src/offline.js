// Asks sw.js to keep the large files as well. `onProgress` gets real file counts.
const NOT_AVAILABLE = 'This browser can’t save a copy here.';
const WAIT = 8000; // milliseconds for the first visit's copy to be ready

const timeout = (ms) => new Promise((_, reject) => { setTimeout(() => reject(new Error('The offline copy isn’t ready yet. Refresh the page and try again.')), ms); });

export async function saveLargeFiles(onProgress) {
  if (!('serviceWorker' in navigator)) throw new Error(NOT_AVAILABLE);
  const { active } = await Promise.race([navigator.serviceWorker.ready, timeout(WAIT)]);
  return new Promise((resolve, reject) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }) => {
      if (data.error) reject(new Error(`Some files weren’t saved. ${data.error}`));
      else if (data.finished) resolve();
      else onProgress(data.done, data.total);
    };
    active.postMessage('save-large-files', [port2]);
  });
}
