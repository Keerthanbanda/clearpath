// The moments that used to swallow a click on the home page: while the live model
// starts, and while its pictures are still arriving over a slow connection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARD, NO_3D, follow, headerLink, measured, openSite, pause } from './site.js';

const MOMENTS = [0, 200, 500, 900, 1400, 2200, 3500];
const LONGEST_FREEZE = 1000; // milliseconds without a new picture on the screen
const WATCH = `window.freezes = [0]; let last = performance.now();
  const look = (now) => { window.freezes.push(now - last); last = now; requestAnimationFrame(look); }; requestAnimationFrame(look);`;

for (const [name, options, limit] of [
  ['with a graphics card', { flags: CARD }, 3000],
  ['without live 3D', { flags: NO_3D }, 3000],
  ['on a slow connection', { flags: NO_3D, network: { megabits: 2, delay: 120 } }, 6000],
]) {
  test(`Workspace opens from the home page at any moment, ${name}`, async (t) => {
    const times = [];
    for (const moment of MOMENTS) {
      const site = await openSite(options); // a new browser each time, with nothing saved
      const page = await site.page();
      page.send('Page.navigate', { url: `${site.site}index.html` }).catch(() => {});
      await page.until("location.pathname === '/index.html' && document.querySelector('.main-nav a')", 15_000);
      await pause(moment);
      try {
        times.push(await follow(page, headerLink('workspace.html'), 'workspace.html', limit));
      } finally {
        await site.close();
      }
    }
    measured(t, 'click', { where: name, times: times.map((ms) => Math.round(ms)) });
  });
}

// The page can be free while the graphics side of the browser is stuck, and then nothing changes on the screen.
test('the screen never freezes while live 3D starts', async (t) => {
  const times = [];
  for (const file of ['index.html', 'explore.html#miniature', 'present.html']) {
    const site = await openSite({ flags: CARD });
    try {
      const page = await site.page({ before: WATCH });
      await page.open(file);
      await pause(6000);
      const longest = Math.round(await page.run('return Math.max(...window.freezes)'));
      assert.ok(longest < LONGEST_FREEZE, `${file} froze for ${longest} ms`);
      times.push(longest);
    } finally {
      await site.close();
    }
  }
  measured(t, 'freeze', { times });
});
