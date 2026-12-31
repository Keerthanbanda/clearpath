// The getting-started panel in the workspace. It never covers the page, and stays
// away once it has been closed.
const KEY = 'clearpath-welcomed';
const $ = (id) => document.getElementById(id);
const isDone = () => { try { return localStorage.getItem(KEY) === 'yes'; } catch { return false; } };
const markDone = () => { try { localStorage.setItem(KEY, 'yes'); } catch { /* it will show again next time */ } };

export function startPanel() {
  const panel = $('start');
  panel.hidden = isDone();
  $('start-hide').addEventListener('click', () => {
    markDone();
    panel.hidden = true;
    $('resume').focus();
  });
  $('start-tour').addEventListener('click', async () => {
    markDone();
    (await import('./demo.js')).startDemo();
  });
  $('show-start').addEventListener('click', () => {
    panel.hidden = false;
    panel.scrollIntoView({ block: 'center' });
    $('start-tour').focus({ preventScroll: true });
  });
}
