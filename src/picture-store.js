// Pictures of models that a visitor keeps with a project. They're too big for the place
// where projects are saved, so they go in the browser's own database on this computer.
export const PICTURE_DATABASE = 'clearpath-pictures';
const STORE = 'pictures';
export const MOST_PICTURES = 12; // for one project

const answer = (request) => new Promise((done, fail) => {
  request.onsuccess = () => done(request.result);
  request.onerror = () => fail(request.error);
});

async function withStore(mode, work) {
  const opening = indexedDB.open(PICTURE_DATABASE, 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore(STORE, { keyPath: 'id' }).createIndex('project', 'project');
  const database = await answer(opening);
  try {
    return await work(database.transaction(STORE, mode).objectStore(STORE));
  } finally {
    database.close();
  }
}

// Newest first. A browser that refuses to save simply has none.
export async function picturesOf(project) {
  try {
    const found = await withStore('readonly', (store) => answer(store.index('project').getAll(project)));
    return found.sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

export async function keepPicture({ project, picture, words }) {
  const savedAt = Date.now();
  if ((await picturesOf(project)).length >= MOST_PICTURES) throw new Error(`A project can keep ${MOST_PICTURES} pictures. Remove one first.`);
  const id = `${project}-${savedAt.toString(36)}`;
  await withStore('readwrite', (store) => answer(store.add({ id, project, picture, words, savedAt })));
  return id;
}

export const removePicture = (id) => withStore('readwrite', (store) => answer(store.delete(id)));

export async function removePicturesOf(project) {
  for (const { id } of await picturesOf(project)) await removePicture(id);
}

// Used when a visitor clears their data. Nothing is left behind.
export function removeAllPictures() {
  return globalThis.indexedDB ? answer(indexedDB.deleteDatabase(PICTURE_DATABASE)) : Promise.resolve();
}
