// Design notes save themselves a moment after typing stops, and when the box is left.
import { LONGEST_NOTES } from './projects.js';
import { projects } from './store.js';

const WAIT = 500; // milliseconds after the last key

export function keepNotes({ box, note, id }) {
  const saved = () => projects.get(id)?.notes ?? '';
  let timer = null;
  const save = () => {
    clearTimeout(timer);
    if (!projects.get(id) || box.value === saved()) return;
    note.textContent = projects.setNotes(id, box.value) ? 'Saved in this browser.' : 'This browser wouldn’t save it. Copy your notes somewhere safe.';
  };
  Object.assign(box, { value: saved(), maxLength: LONGEST_NOTES });
  note.textContent = '';
  box.oninput = () => { clearTimeout(timer); note.textContent = ''; timer = setTimeout(save, WAIT); };
  box.onblur = save;
  window.onpagehide = save;
}
