// Finds and removes everything ClearPath keeps in this browser: models, reports,
// lesson progress, settings and the offline copy.
const PREFIX = 'clearpath-';

const savedKeys = (storage) => Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((key) => key.startsWith(PREFIX));

export function removeSaved(storages) {
  const keys = storages.map((storage) => [storage, savedKeys(storage)]);
  keys.forEach(([storage, names]) => names.forEach((name) => storage.removeItem(name)));
  return keys.reduce((sum, [, names]) => sum + names.length, 0);
}

// The offline copy goes too. A later visit makes a new one.
export async function removeOfflineCopy() {
  if ('serviceWorker' in navigator) {
    const worker = await navigator.serviceWorker.getRegistration();
    await worker?.unregister();
  }
  if (!('caches' in globalThis)) return;
  const copies = (await caches.keys()).filter((name) => name.startsWith(PREFIX));
  await Promise.all(copies.map((name) => caches.delete(name)));
}
