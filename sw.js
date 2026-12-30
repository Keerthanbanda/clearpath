// Keeps a copy of ClearPath in the browser, so it opens without a connection.
// The network always comes first, so nobody is stuck with an old version.
const CACHE = 'clearpath-1';
const LIST = 'offline-files.json';
const FONTS = 'https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Figtree:wght@400;500;600;700;800&display=swap';
const AT_ONCE = 8; // downloads

async function saveAll(files, onEach = () => {}) {
  const cache = await caches.open(CACHE);
  const waiting = [...files];
  const worker = async () => {
    while (waiting.length > 0) {
      const file = waiting.shift();
      const response = await fetch(file, { cache: 'no-cache' });
      if (!response.ok) throw new Error(`${file} could not be saved`);
      await cache.put(file, response);
      onEach();
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
}

// The two typefaces are nice to have. Without them the page uses the computer's own.
async function saveFonts() {
  try {
    const style = await (await fetch(FONTS)).clone().text();
    await saveAll([FONTS, ...new Set(style.match(/https:\/\/fonts\.gstatic\.com[^)]+/g))]);
  } catch (error) {
    console.warn('The typefaces were not saved for offline use.', error);
  }
}

const readList = async () => (await fetch(LIST, { cache: 'no-cache' })).json();

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const { pages } = await readList();
    await saveAll([LIST, ...pages]);
    await saveFonts();
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter((name) => name.startsWith('clearpath-') && name !== CACHE);
    await Promise.all(old.map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function answer(request) {
  const cache = await caches.open(CACHE);
  const url = new URL(request.url);
  const key = url.origin === location.origin ? url.origin + url.pathname : request.url;
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(key, response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match(key.endsWith('/') ? `${key}index.html` : key);
    if (!saved) throw error;
    (await self.clients.matchAll()).forEach((client) => client.postMessage({ offline: true }));
    return saved;
  }
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const ours = url.origin === location.origin && !url.pathname.includes('/api/');
  if (event.request.method === 'GET' && (ours || url.hostname.startsWith('fonts.'))) event.respondWith(answer(event.request));
});

// Settings can ask for the large files too: the campus model and the name reader.
self.addEventListener('message', (event) => {
  if (event.data !== 'save-large-files') return;
  const [port] = event.ports;
  event.waitUntil((async () => {
    try {
      const { large } = await readList();
      let done = 0;
      await saveAll(large, () => { done += 1; port.postMessage({ done, total: large.length }); });
      port.postMessage({ finished: true });
    } catch (error) {
      port.postMessage({ error: error.message });
    }
  })());
});
