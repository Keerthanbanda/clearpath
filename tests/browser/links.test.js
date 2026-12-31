// Clicks links the way a person does, in a real browser, and checks which page opened.
import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { NO_3D, PAGES, arrivedAt, follow, headerLink, inTurns, openSite, pause } from './site.js';

const HEADER = ['index.html', 'workspace.html', 'explore.html', 'learn.html', 'report.html'];
const WITH_HEADER = PAGES.filter((file) => file !== 'present.html');
const markIsUnder = (selector) => `(() => {
  const mark = document.querySelector('.nav-mark').getBoundingClientRect();
  const link = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
  return Math.abs(mark.left - link.left) < 2 && Math.abs(mark.width - link.width) < 2;
})()`;

describe('links, without live 3D', { concurrency: 1 }, () => {
  let site;
  before(async () => { site = await openSite({ flags: NO_3D }); });
  after(() => site.close());

  test('every header link opens its page from every page', async () => {
    const trips = WITH_HEADER.flatMap((from) => HEADER.filter((to) => to !== from).map((to) => [from, to]));
    await Promise.all(inTurns(trips, 3).map(async (mine) => {
      const page = await site.page();
      for (const [from, to] of mine) {
        await page.open(from);
        await follow(page, headerLink(to), to);
        assert.equal(await page.run("return document.querySelector('.main-nav [aria-current=page]').getAttribute('href')"), to);
      }
      assert.deepEqual(page.problems, []);
      await page.close();
    }));
  });

  test('every link in the All tools menu opens its page', async () => {
    const page = await site.page();
    await page.open('index.html');
    const links = await page.run("return [...document.querySelectorAll('.tool-groups a')].map((link) => link.getAttribute('href'))");
    assert.deepEqual([...links].sort(), PAGES.filter((file) => file !== 'index.html').sort());
    for (const file of links) {
      await page.open('about.html');
      await page.click('.tools-open');
      await page.until("document.querySelector('.tool-menu').open");
      await page.until("!document.querySelector('.tool-menu').getAnimations({ subtree: true }).some((a) => a.playState === 'running')");
      await follow(page, `.tool-groups a[href="${file}"]`, file);
    }
    await page.close();
  });

  test('the menu on a phone opens pages by touch', async () => {
    const page = await site.page({ width: 390, height: 844 });
    for (const file of ['workspace.html', 'gallery.html', 'learn.html', 'help.html']) {
      await page.open('index.html');
      await page.tap('.tools-open');
      await page.until("document.querySelector('.tool-menu').open");
      await page.run(`document.querySelector('.tool-groups a[href="${file}"]').scrollIntoView({ block: 'center' })`);
      await page.until("!document.querySelector('.tool-menu').getAnimations({ subtree: true }).some((a) => a.playState === 'running')");
      await page.tap(`.tool-groups a[href="${file}"]`);
      await page.until(arrivedAt(file));
    }
    await page.close();
  });

  test('the gold line stays under the current page while the pointer is on another link', async () => {
    const page = await site.page();
    await page.open('explore.html');
    await page.until(markIsUnder(headerLink('explore.html')));
    const [x, y] = await page.middleOf(headerLink('learn.html'));
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await pause(700);
    assert.equal(await page.run(`return ${markIsUnder(headerLink('explore.html'))}`), true);
    await follow(page, headerLink('learn.html'), 'learn.html');
    await page.until(markIsUnder(headerLink('learn.html')));
    await page.close();
  });

  test('links work when the effects never load and no animation frame is ever drawn', async () => {
    const page = await site.page({ before: 'window.requestAnimationFrame = () => 0; document.startViewTransition = undefined;' });
    await page.send('Network.enable');
    await page.send('Network.setBlockedURLs', { urls: ['*/motion.js', '*/home.js', '*/fx*.js'] });
    for (const file of HEADER.slice(1)) {
      await page.open('index.html');
      await follow(page, headerLink(file), file);
    }
    await page.close();
  });

  test('going back and forward works, and nothing is left saying a page is opening', async () => {
    const page = await site.page();
    await page.open('index.html');
    await follow(page, headerLink('workspace.html'), 'workspace.html');
    await page.run('setTimeout(() => history.back())'); // the page is gone before it could answer
    await page.until(arrivedAt('index.html'));
    assert.equal(await page.run("return 'leaving' in document.documentElement.dataset || Boolean(document.querySelector('.slow-page'))"), false);
    await follow(page, headerLink('workspace.html'), 'workspace.html');
    await page.close();
  });
});
