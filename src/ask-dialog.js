// One small dialog for both naming and confirming. Resolves to null when cancelled.
import { closeDialog, openDialog } from './fx-dialog.js';

const $ = (id) => document.getElementById(id);

export function ask({ title, text = '', value, ok }) {
  const dialog = $('dialog');
  $('dialog-title').textContent = title;
  $('dialog-text').textContent = text;
  $('dialog-field').hidden = value === undefined;
  $('dialog-input').value = value ?? '';
  $('dialog-ok').textContent = ok;
  dialog.returnValue = 'cancel';
  openDialog(dialog, document.activeElement);
  if (value !== undefined) $('dialog-input').select();
  return new Promise((resolve) => {
    dialog.addEventListener('close', () =>
      resolve(dialog.returnValue === 'ok' ? $('dialog-input').value : null), { once: true });
  });
}

// Enter in the name box should save, not press Cancel.
$('dialog-input').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  closeDialog($('dialog'), 'ok');
});
