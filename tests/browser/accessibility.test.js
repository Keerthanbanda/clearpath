// Checks every page the way a screen reader and a keyboard meet it: names, headings,
// contrast, sizes, and that Tab reaches things in order with a visible outline.
import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { pageProblems, unnamedControls } from './page-checks.js';
import { NO_3D, PAGES, inTurns, openSite, pause } from './site.js';

const SETTLE = 900; // milliseconds for the page's own script to finish building it
const SIZES = [[320, 640], [390, 844], [1440, 900]];
const PAGE_SIZES = [...SIZES, [768, 1024], [1024, 768]]; // whole pages are checked on tablets too

// Parts that only exist after someone opens them.
const OPENED = [
  ['index.html', 'All tools menu', "document.querySelector('.tools-open').click()", "document.querySelector('.tool-menu').open"],
  ['index.html', 'search', "document.querySelector('.search-open').click()", "document.querySelector('dialog[open] input')"],
  ['index.html', 'more view tools', "document.querySelector('#more').click()", "document.querySelector('#more').ariaExpanded === 'true'"],
  ['studio.html', 'a plan being drawn', "document.querySelector('#use-sample').click()", "document.querySelector('#studio-work').checkVisibility()"],
  ['learn.html#symbols', 'a lesson', '', "document.querySelector('#activity').checkVisibility()"],
  ['explore.html#school', 'materials', "document.querySelector('#materials-tab').click()", "!document.querySelector('#materials-work').hidden"],
  ['settings.html', 'the graphics report', "document.querySelector('#check-graphics').click()", "!document.querySelector('#graphics-report').hidden"],
  ['index.html?tour', 'the tour card', '', "document.querySelector('.demo-card h2')"],
  ['classroom.html', 'a toolkit page', "document.querySelector('[name=page][value=design]').click()", "document.querySelector('.sheet-table')"],
  ['workspace.html', 'a project', `const { projects } = await import('/src/store.js'); const { TEMPLATES } = await import('/src/templates.js');
    location.hash = projects.create({ name: 'Riverbend hall', ...TEMPLATES[1].create() }).id;`, "document.querySelector('#project-name')?.checkVisibility()"],
  ['explore.html', 'layers', "document.querySelector('#layers-tab')?.click()", 'true'],
];

async function problemsOf(page) {
  return [...(await unnamedControls(page)).map((node) => `no name: ${node}`), ...await pageProblems(page), ...page.problems];
}

describe('accessibility', () => {
  let site;
  before(async () => { site = await openSite({ flags: NO_3D }); });
  after(() => site.close());

  for (const [width, height] of PAGE_SIZES) {
    test(`every page has names, headings, contrast and room to press, at ${width} pixels wide`, async () => {
      const found = [];
      await Promise.all(inTurns(PAGES, 3).map(async (mine) => {
        for (const file of mine) {
          const page = await site.page({ width, height });
          await page.open(file);
          await pause(SETTLE);
          found.push(...(await problemsOf(page)).map((problem) => `${file}: ${problem}`));
          await page.close();
        }
      }));
      assert.deepEqual(found, []);
    });
  }

  for (const [file, name, act, ready] of OPENED) {
    test(`${name} on ${file.split(/[#?]/)[0]} is named and readable once opened`, async () => {
      for (const [width, height] of SIZES) {
        const page = await site.page({ width, height });
        await page.open(file);
        await pause(SETTLE);
        if (act) await page.run(act);
        await page.until(ready);
        await pause(700);
        assert.deepEqual(await problemsOf(page), [], `${width} pixels wide`);
        await page.close();
      }
    });
  }

  test('Tab goes through a page in reading order, and every stop has a visible outline', async () => {
    const page = await site.page();
    for (const file of ['index.html', 'workspace.html', 'settings.html', 'gallery.html']) {
      await page.open(file);
      await pause(SETTLE);
      const stops = [];
      for (let i = 0; i < 14; i++) {
        await page.press('Tab');
        stops.push(await page.run(`
          const node = document.activeElement;
          const seen = node.matches('input') ? node.closest('label') ?? node : node;
          const drawn = [node, seen].some((one) => { const s = getComputedStyle(one); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || s.boxShadow !== 'none'; });
          const all = [...document.querySelectorAll('*')];
          return { at: all.indexOf(node), name: node.outerHTML.slice(0, 90), drawn };
        `));
      }
      stops.slice(1).forEach((stop, i) => assert.ok(stop.at > stops[i].at, `${file}: ${stop.name} comes too late`));
      assert.deepEqual(stops.filter(({ drawn }) => !drawn), [], file);
    }
    await page.close();
  });

  test('the first Tab stop skips to the page, and Escape closes the menu and gives focus back', async () => {
    const page = await site.page();
    await page.open('workspace.html');
    await page.press('Tab');
    assert.equal(await page.run("return document.activeElement.className"), 'skip');
    await page.press('Enter');
    await page.until("document.activeElement.id === 'content'");
    await page.run("document.querySelector('.tools-open').focus()");
    await page.press('Enter');
    await page.until("document.querySelector('.tool-menu').open");
    await page.press('Escape');
    await page.until("!document.querySelector('.tool-menu').open");
    assert.equal(await page.run('return document.activeElement.className'), 'tools-open');
    await page.close();
  });

  test('skipping to the page keeps the building or lesson that was open', async () => {
    const page = await site.page();
    for (const [file, name] of [['explore.html#library', '#name'], ['learn.html#nearest', '#lesson-title']]) {
      await page.open(file);
      const before = await page.until(`document.querySelector(${JSON.stringify(name)})?.textContent.trim()`);
      await page.run("document.querySelector('.skip').focus()");
      await page.press('Enter');
      await page.until("document.activeElement.id === 'content'");
      await pause(300);
      assert.equal(await page.run(`return document.querySelector(${JSON.stringify(name)}).textContent.trim()`), before, file);
      assert.equal(await page.run('return location.hash'), new URL(file, site.site).hash);
    }
    await page.close();
  });

  test('text at 200% still fits, with nothing cut off sideways', async () => {
    const page = await site.page({ width: 720, height: 450 }); // the same as 1440 x 900 zoomed to 200%
    for (const file of PAGES) {
      await page.open(file);
      await pause(200);
      assert.equal(await page.run('return document.documentElement.scrollWidth - innerWidth <= 0'), true, file);
    }
    await page.close();
  });
});
