// The first visit to the workspace: what ClearPath is and three ways in. It shows
// once, and can be opened again from the page.
import { closeDialog, openDialog } from './fx-dialog.js';
import { element, symbol } from './format.js';

const KEY = 'clearpath-welcomed';
const WAYS = [
  { icon: 'play', title: 'Show me around', text: 'A guided demo of the whole app. Two or three minutes, and you can stop any time.', demo: true },
  { icon: 'cube', title: 'Try a sample building', text: 'Run a drill in a made-up school, then close an exit.', href: 'simulator.html?template=school&build' },
  { icon: 'pencil', title: 'Make my own', text: 'Draw a made-up floor plan or add a picture of one.', href: 'studio.html?new' },
];
const isDone = () => { try { return localStorage.getItem(KEY) === 'yes'; } catch { return true; } };
const markDone = () => { try { localStorage.setItem(KEY, 'yes'); } catch { /* it will show again next time */ } };

export function openWelcome(trigger) {
  const dialog = element('dialog', '', 'welcome');
  dialog.setAttribute('aria-labelledby', 'welcome-title');
  const title = element('h2', 'See how a building empties');
  title.id = 'welcome-title';
  const list = element('ul');
  list.append(...WAYS.map(({ icon, title: name, text, href, demo }) => {
    const item = element('li');
    const way = element(demo ? 'button' : 'a');
    if (href) way.href = href;
    way.append(symbol(`i-${icon}`), element('b', name), element('small', text));
    way.addEventListener('click', async () => {
      markDone();
      if (demo) (await import('./demo.js')).startDemo();
    });
    item.append(way);
    return item;
  }));
  const skip = element('button', 'Skip, I’ll look around');
  skip.type = 'button';
  const leave = () => { markDone(); closeDialog(dialog).then(() => dialog.remove()); };
  skip.addEventListener('click', leave);
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); leave(); });
  dialog.append(title, element('p', 'ClearPath is for students and teachers. You build a made-up school, run a practice drill in it, and find out why lines form and who gets left with a longer way out.'),
    list, element('p', 'It’s a teaching model. It can’t plan a real evacuation, so please don’t draw a real school.', 'hint'), skip);
  document.body.append(dialog);
  openDialog(dialog, trigger);
}

export function welcomeFirstVisit() {
  const demoIsOn = sessionStorage.getItem('clearpath-demo') !== null;
  if (!isDone() && !demoIsOn) openWelcome(null);
}
