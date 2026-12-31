// Visits once, switches the server off, and then uses ClearPath anyway.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NO_3D, PAGES, arrivedAt, measured, openSite } from './site.js';

const READY = `(async () => {
  const { pages } = window.offlineList ??= await (await fetch('offline-files.json')).json();
  const saved = await Promise.all(pages.map((page) => caches.match(page, { ignoreSearch: true })));
  return Boolean(navigator.serviceWorker.controller) && saved.every(Boolean) && pages.length;
})()`;

test('after one visit, every page opens with the server switched off', async (t) => {
  const site = await openSite({ flags: NO_3D });
  try {
    const page = await site.page();
    await page.open('index.html');
    const files = await page.until(`await ${READY}`, 30_000);
    await site.stopServer();
    for (const file of PAGES) {
      await page.send('Page.navigate', { url: `${site.site}${file}` });
      await page.until(file === 'present.html' ? "location.pathname === '/present.html' && document.querySelector('#clock')?.textContent" : arrivedAt(file), 9000);
    }

    // Not only the pages: a drill, a plan and a saved project work too.
    await page.send('Page.navigate', { url: `${site.site}simulator.html?template=library` });
    await page.until("document.querySelector('#play') && !document.querySelector('#play').disabled", 9000);
    await page.click('#play');
    await page.until("Number(document.querySelector('#safe').textContent) > 0", 20_000);
    await page.send('Page.navigate', { url: `${site.site}how-it-works.html` });
    await page.until(`document.readyState === 'complete' && ${arrivedAt('how-it-works.html')}`, 9000);
    await page.click('#read-plan');
    await page.until("/14 rooms/.test(document.querySelector('#read-result').textContent)", 12_000);
    measured(t, 'offline', { pages: PAGES.length, files });
  } finally {
    await site.close();
  }
});
