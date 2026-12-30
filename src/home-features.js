// The menu with every feature, opened from the bar at the bottom of the home page.
import { element, symbol } from './format.js';
import { closeDialog, openDialog } from './fx-dialog.js';

const FEATURES = [
  ['workspace.html', 'grid', 'Workspace', 'Your saved models and reports'], ['studio.html', 'pencil', 'Blueprint Studio', 'Draw a plan or read a picture'],
  ['explore.html', 'cube', 'Model Explorer', 'Look inside, in seven styles'], ['simulator.html', 'play', 'Simulation Lab', 'Run a drill and close an exit'],
  ['compare.html', 'twin', 'TwinView', 'Two drills at the same time'], ['learn.html', 'cap', 'Learning Lab', 'Predict, run, find out'],
  ['access.html', 'person', 'Accessibility Explorer', 'Who can use which exit?'], ['classroom.html', 'book', 'Classroom Hub', 'Lesson plans and questions'],
  ['report.html', 'report', 'Reports', 'Results to print or export'], ['how-it-works.html', 'layers', 'Technology Lab', 'How the model works'],
  ['help.html', 'help', 'Help Center', 'Shortcuts and fixes'], ['settings.html', 'settings', 'Settings', 'Motion, text and contrast'],
];
const $ = (id) => document.getElementById(id);

export function startFeatures() {
  $('feature-list').append(...FEATURES.map(([href, icon, name, about]) => {
    const link = element('a');
    link.href = href;
    link.append(symbol(`i-${icon}`), element('b', name), element('small', about));
    return link;
  }));
  const menu = $('feature-menu');
  $('features').addEventListener('click', () => { openDialog(menu, $('features')); $('features').setAttribute('aria-expanded', 'true'); });
  $('feature-close').addEventListener('click', () => closeDialog(menu));
  menu.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(menu); });
  menu.addEventListener('close', () => $('features').setAttribute('aria-expanded', 'false'));
  menu.addEventListener('click', (e) => { if (e.target === menu) closeDialog(menu); });
}
