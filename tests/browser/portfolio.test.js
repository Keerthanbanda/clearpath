// The project portfolio: everything a visitor saves comes back, and all of it can be removed.
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { NO_3D, openSite } from './site.js';

const start = `const { projects } = await import('/src/store.js'); const { TEMPLATES } = await import('/src/templates.js');`;

describe('project portfolio', () => {
  test('a project keeps its star, notes and pictures, and a file brings it back', async () => {
    const site = await openSite({ flags: NO_3D });
    try {
      const page = await site.page();
      await page.open('workspace.html');
      const id = await page.run(`${start} return projects.create({ name: 'Riverbend hall', ...TEMPLATES[1].create() }).id;`);

      // Keep a view in the Model Explorer, then follow its link back.
      await page.open(`explore.html#${id}`);
      await page.until("document.querySelector('#name').textContent === 'Riverbend hall'", 9000);
      await page.click('#keep-view');
      await page.until("document.querySelector('#kept-note a')", 9000);
      await page.click('#kept-note a');
      await page.until("document.querySelector('#project-name')?.textContent === 'Riverbend hall' && document.querySelectorAll('#kept img').length === 1", 9000);
      assert.equal(await page.run("return document.querySelectorAll('#story li').length"), 4);

      await page.click('#project-favorite');
      await page.run("const box = document.querySelector('#project-notes'); box.value = 'Try a second ramp.'; box.dispatchEvent(new Event('input')); box.focus(); box.blur();");
      assert.match(await page.run("return document.querySelector('#notes-saved').textContent"), /Saved/);

      // A new visit shows the same things.
      await page.open('help.html');
      await page.open(`workspace.html#${id}`);
      await page.until("document.querySelectorAll('#kept img').length === 1", 9000);
      const again = await page.run("return [document.querySelector('#project-favorite').getAttribute('aria-pressed'), document.querySelector('#project-notes').value]");
      assert.deepEqual(again, ['true', 'Try a second ramp.']);

      // Back in the list, the saved file makes a second copy.
      await page.click('#all-projects');
      await page.until("document.querySelectorAll('.project').length === 1", 4000);
      await page.run(`${start} const { toFile } = await import('/src/project-file.js');
        const input = document.querySelector('#file'); const box = new DataTransfer();
        box.items.add(new File([toFile(projects.all)], 'mine.clearpath.json')); input.files = box.files; input.dispatchEvent(new Event('change'));`);
      await page.until("document.querySelectorAll('.project').length === 2", 4000);
      await page.run(`const input = document.querySelector('#file'); const box = new DataTransfer();
        box.items.add(new File(['hello'], 'other.json')); input.files = box.files; input.dispatchEvent(new Event('change'));`);
      await page.until("document.querySelector('#desk-note').textContent.includes('isn’t a ClearPath')", 4000);

      // Removing everything really removes everything, pictures too.
      await page.open('settings.html');
      assert.match(await page.run("return document.querySelector('#saved-now').textContent"), /2 projects/);
      await page.click('#remove-all');
      await page.click('#remove-yes');
      await page.until("document.querySelector('#saved-now').textContent.includes('0 projects')", 9000);
      const left = await page.run("return [Object.keys(localStorage).filter((key) => key.startsWith('clearpath-')), (await indexedDB.databases()).map(({ name }) => name)]");
      assert.deepEqual(left, [[], []]);
      assert.deepEqual(page.problems, []);
    } finally {
      await site.close();
    }
  });
});
