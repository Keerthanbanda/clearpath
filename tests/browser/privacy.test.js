// Writes down every request the browser makes while someone uses ClearPath, and checks
// that none of them carries anything away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NO_3D, PAGES, inTurns, measured, openSite, pause } from './site.js';

const TYPEFACES = ['fonts.googleapis.com', 'fonts.gstatic.com']; // the only outside service

test('drawing, drilling, writing notes and saving send nothing away', async (t) => {
  const site = await openSite({ flags: NO_3D, record: true });
  try {
    const page = await site.page();
    await Promise.all(inTurns(PAGES, 3).map(async (mine) => {
      const visitor = await site.page();
      for (const file of mine) {
        await visitor.open(file);
        await pause(250);
      }
      await visitor.close();
    }));
    await page.open('studio.html?new'); // reads a picture of a plan, like an upload
    await page.click('#use-sample');
    await page.until("document.querySelector('#read-plan').checkVisibility()");
    await page.click('#read-plan');
    await page.until("!document.querySelector('#run-school').disabled", 25_000);
    await page.run("const box = document.querySelector('#project-name'); box.value = 'Hidden Creek'; ['input', 'change'].forEach((type) => box.dispatchEvent(new Event(type, { bubbles: true })));");
    for (let i = 0; i < 5 && !await page.run("return document.querySelector('#run-school').checkVisibility()"); i++) { // check, people, build
      await page.click('#step-next');
      await pause(300);
    }
    await page.click('#run-school');
    await page.until("location.pathname.endsWith('simulator.html') && document.querySelector('#play')", 12_000);
    await page.click('#play');
    await pause(1500);
    const id = await page.run("const { projects } = await import('/src/store.js'); return projects.all[0].id;");
    await page.open(`workspace.html#${id}`);
    await page.until("document.querySelector('#project-notes')");
    await page.run("const box = document.querySelector('#project-notes'); box.value = 'Only for me'; box.dispatchEvent(new Event('input')); box.focus(); box.blur();");
    await pause(500);

    const { requests } = site.browser;
    const ours = new URL(site.site).host;
    const web = requests.filter(({ url }) => /^https?:/.test(url));
    const outside = [...new Set(web.map(({ url }) => new URL(url)).filter(({ host }) => host !== ours).map(({ host }) => host))];
    assert.deepEqual(outside.filter((host) => !TYPEFACES.includes(host)), []);
    assert.deepEqual(web.filter(({ method, sends }) => method !== 'GET' || sends), []);
    assert.deepEqual(web.filter(({ url }) => /Hidden|Creek|Only/i.test(decodeURIComponent(url))), [], 'something typed ended up in an address');
    measured(t, 'privacy', { requests: web.length, outside });
  } finally {
    await site.close();
  }
});
