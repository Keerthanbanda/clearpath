// The graphics check in Settings: a button, the models it drew, and what it found.
import { element } from './format.js';
import { askForLiveAnyway } from './gl.js';
import { checkGraphics } from './graphics-check.js';
import { explain, reportRows } from './graphics-words.js';
import { changeSettings } from './motion-setting.js';

export function openGraphicsPanel({ button, note, box }) {
  let checks = 0;

  async function check() {
    checks += 1;
    button.disabled = true;
    note.textContent = 'Drawing the models…';
    const canvas = Object.assign(element('canvas', '', 'checked-model'), { width: 640, height: 400 });
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'The campus, as this browser draws it');
    const stand = element('div', '', 'checked-stand');
    stand.append(canvas);
    box.replaceChildren(stand);
    box.hidden = false;
    try {
      const report = await checkGraphics(canvas);
      show(report, stand);
      note.textContent = checks > 1 ? 'Checked again.' : 'Done.';
    } catch (error) {
      console.warn(error.message);
      box.hidden = true;
      note.textContent = `The check stopped: ${error.message}`;
    }
    button.textContent = 'Check again';
    button.disabled = false;
  }

  function show(report, stand) {
    const { title, cause, text } = explain(report);
    const words = element('div', '', 'checked-words');
    words.append(element('h3', title), ...(cause ? [element('p', `What’s holding it back: ${cause.toLowerCase()}`, 'checked-cause')] : []), element('p', text), actions(report));
    const list = element('dl', '', 'checked-list');
    reportRows(report).forEach(([name, found]) => {
      const row = element('div');
      row.append(element('dt', name), element('dd', found));
      list.append(row);
    });
    box.replaceChildren(stand, words, list);
  }

  // Only what could really change the result is offered.
  function actions(report) {
    const row = element('p', '', 'run-row');
    const add = (label, run) => row.append(Object.assign(element('button', label), { type: 'button', onclick: run }));
    const { live, why } = report.campus;
    if (!live && why === 'slow') add('Use live 3D anyway', () => { askForLiveAnyway(); check(); });
    if (!live && why === 'chosen') add('Use live 3D again', () => { changeSettings({ campus: 'auto' }); check(); });
    if (live && report.kind === 'software') add('Use pictures instead', () => { changeSettings({ campus: 'pictures' }); check(); });
    const copied = element('span');
    copied.setAttribute('role', 'status');
    add('Copy this report', async () => {
      const lines = [explain(report).title, ...reportRows(report).map((pair) => pair.join(': ')), `Browser: ${navigator.userAgent}`];
      try {
        await navigator.clipboard.writeText(lines.join('\n'));
        copied.textContent = 'Copied.';
      } catch {
        copied.textContent = 'This browser didn’t allow copying.';
      }
    });
    row.append(copied);
    return row;
  }

  button.addEventListener('click', check);
}
