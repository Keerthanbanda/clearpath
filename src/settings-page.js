// Every display choice in one place. Each one is saved in this browser.
import { shatter } from './fx-particles.js';
import { saveLargeFiles } from './offline.js';
import { removeOfflineCopy, removeSaved } from './saved-data.js';
import { changeSettings, isStill, resetSettings, settings } from './motion-setting.js';

const BURST = 320; // how hard the pieces fly
const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const systemIsStill = window.matchMedia('(prefers-reduced-motion: reduce)');
const isNumber = (value) => value !== '' && Number.isFinite(Number(value));

function show() {
  const now = settings();
  document.querySelectorAll('[data-effect]').forEach((input) => {
    input.checked = now[input.dataset.effect];
    input.disabled = isStill() && input.dataset.effect !== 'contrast';
  });
  document.querySelectorAll('[data-choice] input').forEach((input) => {
    input.checked = String(now[input.name]) === input.value;
  });
  $('intensity').value = now.intensity;
  $('intensity').disabled = isStill();
  $('intensity-text').textContent = `${Math.round(now.intensity * 100)}%`;
  $('still').checked = isStill();
  $('still').disabled = systemIsStill.matches;
  $('still-note').hidden = !systemIsStill.matches;
  $('sound').checked = root.dataset.sound === 'on';
  $('break').disabled = !now.particles || isStill();
  $('break-note').hidden = !$('break').disabled;
}

// Motion and sound are also in the footer, so they are saved the same way it does.
function saveSwitch(name, value) {
  root.dataset[name] = value;
  try { localStorage.setItem(`clearpath-${name}`, value); } catch { /* storage is off */ }
  window.dispatchEvent(new CustomEvent('clearpath-settings'));
}

document.querySelectorAll('[data-effect]').forEach((input) => input.addEventListener('change', () => {
  changeSettings({ [input.dataset.effect]: input.checked });
  if (input.dataset.effect === 'pages') {
    if (input.checked) delete root.dataset.pages;
    else root.dataset.pages = 'plain';
  }
}));
document.querySelectorAll('[data-choice] input').forEach((input) => input.addEventListener('change', () =>
  changeSettings({ [input.name]: isNumber(input.value) ? Number(input.value) : input.value })));
$('intensity').addEventListener('input', () => changeSettings({ intensity: Number($('intensity').value) }));
$('still').addEventListener('change', () => saveSwitch('motion', $('still').checked ? 'still' : 'full'));
$('sound').addEventListener('change', () => saveSwitch('sound', $('sound').checked ? 'on' : 'off'));
$('break').addEventListener('click', () => shatter($('break-picture'), { burst: BURST }));
$('reset').addEventListener('click', () => {
  resetSettings();
  delete root.dataset.pages;
  saveSwitch('motion', 'full');
  saveSwitch('sound', 'off');
  $('reset-note').textContent = 'Everything is back to normal.';
});
$('save-large').addEventListener('click', async () => {
  $('save-large').disabled = true;
  $('save-bar').hidden = false;
  $('save-note').textContent = 'Saving…';
  try {
    await saveLargeFiles((done, total) => {
      $('save-bar').value = done / total;
      $('save-note').textContent = `${done} of ${total} files`;
    });
    $('save-note').textContent = 'Saved. ClearPath now works here without a connection.';
  } catch (error) {
    $('save-note').textContent = error.message;
  }
  $('save-bar').hidden = true;
  $('save-large').disabled = false;
});
function askToRemove(asking) {
  $('remove-sure').hidden = !asking;
  $('remove-all').hidden = asking;
  $(asking ? 'remove-no' : 'remove-all').focus();
}
$('remove-all').addEventListener('click', () => { $('remove-note').textContent = ''; askToRemove(true); });
$('remove-no').addEventListener('click', () => askToRemove(false));
$('remove-yes').addEventListener('click', async () => {
  try {
    removeSaved([localStorage, sessionStorage]);
    await removeOfflineCopy();
    askToRemove(false);
    $('remove-note').textContent = 'Removed. Nothing from ClearPath is saved here now.';
  } catch (error) {
    console.warn(error.message);
    askToRemove(false);
    $('remove-note').textContent = 'Some of it couldn’t be removed. Clear this site’s data in your browser’s settings.';
  }
});
window.addEventListener('clearpath-settings', show);
systemIsStill.addEventListener('change', show);
show();
