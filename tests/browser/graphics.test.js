// The graphics check in Settings, with and without live 3D.
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { CARD, NO_3D, measured, openSite } from './site.js';

const CHECK = `
  document.querySelector('#check-graphics').click();
  while (!document.querySelector('.checked-list') || document.querySelector('#check-graphics').disabled) await new Promise((done) => setTimeout(done, 100));
  const model = document.querySelector('.checked-model');
  return { shown: !model || model.checkVisibility({ visibilityProperty: true, opacityProperty: true }), title: document.querySelector('.checked-words h3').textContent, words: document.querySelector('.checked-words').textContent,
    rows: Object.fromEntries([...document.querySelectorAll('.checked-list div')].map((row) => [...row.children].map((cell) => cell.textContent))) };`;

async function withSite(flags, run) {
  const site = await openSite({ flags });
  try {
    const page = await site.page();
    await page.open('settings.html');
    await run(page);
    assert.deepEqual(page.problems, []);
  } finally {
    await site.close();
  }
}

describe('graphics check', () => {
  test('without live 3D it says pictures, names the cause, and practice buildings still work', () => withSite(NO_3D, async (page) => {
    const { title, words, rows } = await page.run(CHECK);
    assert.match(title, /preview pictures/);
    assert.match(words, /browser setting/i);
    assert.match(rows['ClearPath campus'], /pictures/);
    assert.match(rows['Practice buildings'], /without a graphics card/);
    assert.equal(rows['WebGL 2, needed for live 3D'], 'Missing');
    assert.notEqual(rows.Messages, 'None');
  }));

  test('with a graphics card it reports live 3D, and choosing pictures is respected', (t) => withSite(CARD, async (page) => {
    const first = await page.run(CHECK);
    assert.ok(first.shown, 'the campus in the report can’t be seen');
    if (first.rows['Graphics card in use'] === 'Yes') {
      assert.equal(first.rows['ClearPath campus'], 'Live 3D');
      measured(t, 'graphics', { campus: first.rows['One small picture of the campus'], practice: first.rows['One picture of a practice building'] });
    }
    await page.run("document.querySelector('[name=campus][value=pictures]').click()");
    const second = await page.run(CHECK);
    assert.match(second.rows['ClearPath campus'], /pictures/);
    assert.match(second.words, /your choice/i);
    await page.open('explore.html#miniature');
    await page.until("document.querySelector('#view-status').textContent.includes('You chose pictures')", 9000);
  }));
});
