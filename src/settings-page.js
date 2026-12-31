// Every display choice in one place. Each one is saved in this browser.
import { showEffects } from './effect-list.js';
import { openGraphicsPanel } from './graphics-panel.js';
import { saveLargeFiles } from './offline.js';
import { downloadText } from './download.js';
import { removeAllPictures } from './picture-store.js';
import { toFile } from './project-file.js';
import { removeOfflineCopy, removeSaved } from './saved-data.js';
import { projects } from './store.js';
import { changeSettings, isStill, resetSettings, roomForCursor, settings } from './motion-setting.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const systemIsStill = window.matchMedia('(prefers-reduced-motion: reduce)');
const isNumber = (value) => value !== '' && Number.isFinite(Number(value));

const showSwitches = showEffects({ mouse: $('effects-mouse'), page: $('effects-page'), model: $('effects-model') }, $('effects-note'));

function show() {
  const now = settings();
  document.querySelectorAll('[data-effect]').forEach((input) => {
    input.checked = now[input.dataset.effect];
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
  $('touch-note').hidden = roomForCursor();
  showSwitches();
}

// Motion and sound are also in the footer, so they are saved the same way it does.
function saveSwitch(name, value) {
  root.dataset[name] = value;
  try { localStorage.setItem(`clearpath-${name}`, value); } catch { /* storage is off */ }
  window.dispatchEvent(new CustomEvent('clearpath-settings'));
}

document.querySelectorAll('[data-effect]').forEach((input) => input.addEventListener('change', () => {
  changeSettings({ [input.dataset.effect]: input.checked });
}));
document.querySelectorAll('[data-choice] input').forEach((input) => input.addEventListener('change', () =>
  changeSettings({ [input.name]: isNumber(input.value) ? Number(input.value) : input.value })));
$('intensity').addEventListener('input', () => changeSettings({ intensity: Number($('intensity').value) }));
$('still').addEventListener('change', () => saveSwitch('motion', $('still').checked ? 'still' : 'full'));
$('sound').addEventListener('change', () => saveSwitch('sound', $('sound').checked ? 'on' : 'off'));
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
openGraphicsPanel({ button: $('check-graphics'), note: $('check-note'), box: $('graphics-report') });
function showSaved() {
  const all = projects.all;
  const count = (number, word) => `${number} ${word}${number === 1 ? '' : 's'}`;
  $('saved-now').textContent = `Here now: ${count(all.length, 'project')} and ${count(all.reduce((sum, { reports }) => sum + reports.length, 0), 'report')}.`;
  $('export-all').disabled = all.length === 0;
}
$('export-all').addEventListener('click', () => {
  downloadText('clearpath-projects.clearpath.json', toFile(projects.all), 'application/json');
  $('export-note').textContent = 'Downloaded. Open the file from your workspace to bring everything back.';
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
    await removeAllPictures();
    showSaved();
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
showSaved();
