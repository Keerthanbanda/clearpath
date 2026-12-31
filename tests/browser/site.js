// Starts a private copy of ClearPath for the browser tests, on a free port and with no AI key.
import { readFileSync } from 'node:fs';
import { createApp } from '../../server/server.js';
import { openBrowser } from '../../tools/browser/chrome.mjs';

export const PAGES = ['index', 'workspace', 'gallery', 'studio', 'explore', 'simulator', 'compare', 'report', 'learn', 'access',
  'how-it-works', 'classroom', 'worksheet', 'posters', 'present', 'help', 'settings', 'about'].map((name) => `${name}.html`);
export const titleOf = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8').match(/<title>(.*?)<\/title>/)[1];

export const NO_3D = ['--disable-gpu', '--disable-3d-apis'];
export const CARD = process.platform === 'darwin' ? ['--use-angle=metal'] : [];

const noAi = { messages: {}, models: { list: () => { throw new Error('No key in tests'); }, retrieve: () => { throw new Error('No key in tests'); } } };

// Only the server, for a browser that isn't Chrome.
export async function startServer() {
  const server = createApp({ client: noAi });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  return { server, site: `http://localhost:${server.address().port}/` };
}

export async function openSite(options = {}) {
  const { server, site } = await startServer();
  const browser = await openBrowser({ site, ...options });
  const stopServer = async () => {
    if (!server.listening) return;
    server.closeAllConnections();
    await new Promise((done) => { server.close(done); });
  };
  return {
    browser, site, stopServer,
    page: (more) => browser.page(more),
    async close() {
      await browser.close();
      await stopServer();
    },
  };
}

// The page really changed: the address, the title and a heading anyone can see.
export const arrivedAt = (file) => `(() => {
  const name = location.pathname.split('/').at(-1) || 'index.html';
  const heading = [...document.querySelectorAll('h1')].find((h) => h.checkVisibility() && h.textContent.trim());
  return name === ${JSON.stringify(file)} && document.title.length > 0 && heading ? { heading: heading.textContent.trim(), title: document.title } : null;
})()`;

// Something a test measured, for tools/test-report.mjs to write down.
export const measured = (t, what, values) => t.diagnostic(`measured ${JSON.stringify({ what, ...values })}`);
export const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });
export const headerLink = (file) => `.main-nav a[href="${file}"]`;

// Clicks a link and gives back how many milliseconds the next page took to open.
export async function follow(page, selector, file, limit = 4000) {
  const start = performance.now();
  await page.click(selector);
  const { title } = await page.until(arrivedAt(file), limit);
  const took = performance.now() - start; // with the click itself, which waits too when the browser is busy
  if (title !== titleOf(file).replaceAll('&amp;', '&')) throw new Error(`${file} opened with the title ${title}`);
  if (took > limit) throw new Error(`${file} took ${Math.round(took)} ms to open, more than ${limit}`);
  return took;
}

// Splits a list so several browser tabs can work through it at the same time.
export const inTurns = (list, tabs) => Array.from({ length: tabs }, (_, i) => list.filter((_item, at) => at % tabs === i));
