// The last few models opened in the Model Explorer, newest first. Only their ids are
// kept, in this browser.
const KEY = 'clearpath-recent';
const MOST = 6;
const usable = () => { try { return globalThis.localStorage; } catch { return null; } };

export function recentModels(storage = usable()) {
  try {
    const ids = JSON.parse(storage?.getItem(KEY) ?? '[]');
    return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string').slice(0, MOST) : [];
  } catch {
    return []; // something else wrote here
  }
}

export function noteModel(id, storage = usable()) {
  const ids = [id, ...recentModels(storage).filter((other) => other !== id)].slice(0, MOST);
  try { storage?.setItem(KEY, JSON.stringify(ids)); } catch { /* storage is full or off */ }
  return ids;
}
