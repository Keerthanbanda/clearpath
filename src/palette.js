// Search and commands: type to find a page, a model, a lesson or an action.
import { closeDialog, openDialog } from './fx-dialog.js';
import { element, symbol } from './format.js';
import { ACTIVITIES } from './activities.js';
import { LESSONS } from './lessons.js';
import { projects } from './store.js';
import { TEMPLATES } from './templates.js';

const go = (href) => () => { location.href = href; };
const PAGES = [
  ['Create a new model', 'studio.html?new', 'plus', 'draw blank project blueprint'], ['Workspace', 'workspace.html', 'grid', 'my models projects saved'],
  ['Blueprint Studio', 'studio.html', 'pencil', 'edit map floor plan picture'], ['Model Explorer', 'explore.html', 'cube', '3d architecture miniature'], ['Model Gallery', 'gallery.html', 'grid', 'sample buildings templates library university'],
  ['Presentation', 'present.html', 'play', '90 seconds judge show pitch'],
  ['Simulation Lab', 'simulator.html', 'play', 'drill evacuation run'], ['TwinView comparison', 'compare.html', 'twin', 'two compare side'],
  ['Learning Lab', 'learn.html', 'cap', 'lessons drill lab predict'], ['Inclusive Design Lab', 'access.html', 'person', 'accessibility explorer wheelchair step-free ramps signs contrast'],
  ['Classroom Hub', 'classroom.html', 'book', 'teacher discussion lesson plan'], ['Technology Lab', 'how-it-works.html', 'layers', 'how it works math ai'],
  ['Reports', 'report.html', 'report', 'print export results'], ['Class worksheet', 'worksheet.html', 'print', 'print questions'],
  ['Practice posters', 'posters.html', 'print', 'print directions'], ['Accessibility and motion settings', 'settings.html', 'settings', 'reduce contrast text size cursor effects'],
  ['Help Center', 'help.html', 'help', 'shortcuts problems questions'], ['About and privacy', 'about.html', 'info', 'data upload'], ['Take the short tour', 'index.html?tour', 'play', 'demo show around intro start'], ['Take the full tour', 'index.html?demo', 'play', 'demo show around guided'], ['Before and after quiz', 'learn.html#check', 'cap', 'test score'], ['Home', 'index.html', 'grid', 'start landing'],
].map(([name, href, icon, words]) => ({ group: 'Go to', name, icon, words, run: go(href) }));

let onThisPage = [];
let dialog = null;
let shown = [];
let picked = 0;

// Pages can add their own actions: { name, icon, words, run }.
export function registerCommands(commands) {
  onThisPage = commands.map((command) => ({ words: '', icon: 'arrow', ...command, group: 'On this page' }));
}

const everything = () => [
  ...onThisPage, ...PAGES,
  ...projects.all.map((p) => ({ group: 'Your models', name: p.name, icon: 'cube', words: 'open simulator', run: () => { projects.open(p.id); location.href = 'simulator.html'; } })),
  ...TEMPLATES.map((t) => ({ group: 'Sample buildings', name: t.name, icon: 'cube', words: `sample ${t.about}`, run: go(`simulator.html?template=${t.id}&build`) })),
  ...[...ACTIVITIES, ...LESSONS].map((l) => ({ group: 'Lessons', name: l.title, icon: 'cap', words: `lesson ${l.idea ?? l.goal}`, run: go(`learn.html#${l.id}`) })),
];

// Every word typed has to appear somewhere. Matches at the start of the name come first.
export function findCommands(commands, text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return commands;
  const score = ({ name, words: extra = '' }) => {
    const [title, rest] = [name.toLowerCase(), extra.toLowerCase()];
    if (!words.every((word) => title.includes(word) || rest.includes(word))) return 0;
    return 1 + (title.startsWith(words[0]) ? 3 : 0) + (words.every((word) => title.includes(word)) ? 2 : 0);
  };
  return commands.map((command) => ({ command, points: score(command) })).filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points).map(({ command }) => command);
}

function pick(i) {
  picked = shown.length ? (i + shown.length) % shown.length : 0;
  dialog.querySelectorAll('[role=option]').forEach((node, k) => node.setAttribute('aria-selected', String(k === picked)));
  const node = dialog.querySelector(`#command-${picked}`);
  node?.scrollIntoView({ block: 'nearest' });
  if (node) dialog.querySelector('input').setAttribute('aria-activedescendant', node.id);
  else dialog.querySelector('input').removeAttribute('aria-activedescendant');
}

async function run(command) {
  await closeDialog(dialog);
  command.run();
}

function show() {
  const text = dialog.querySelector('input').value.trim();
  shown = findCommands(everything(), text).slice(0, 40);
  if (text) shown = [...shown, { group: 'Help', name: `Ask: ${text}`, icon: 'help', run: go(`help.html?q=${encodeURIComponent(text)}`) }];
  let group = '';
  const nodes = shown.flatMap((command, i) => {
    const row = element('div', '', 'command');
    row.id = `command-${i}`;
    row.setAttribute('role', 'option');
    row.append(symbol(`i-${command.icon}`), element('span', command.name));
    row.addEventListener('pointermove', () => { if (picked !== i) pick(i); });
    row.addEventListener('click', () => run(command));
    if (command.group === group) return [row];
    group = command.group;
    const heading = element('p', group, 'label');
    heading.setAttribute('role', 'presentation');
    return [heading, row];
  });
  dialog.querySelector('.commands').replaceChildren(...(nodes.length ? nodes : [element('p', 'Nothing matches that. Try “drill”, “worksheet” or “contrast”.', 'hint')]));
  pick(0);
}

function build() {
  dialog = element('dialog', '', 'palette');
  dialog.setAttribute('aria-label', 'Search and commands');
  dialog.innerHTML = `<div class="palette-top"><svg class="icon" aria-hidden="true"><use href="#i-search"/></svg><input type="text" role="combobox" aria-expanded="true" aria-controls="commands" aria-autocomplete="list" aria-label="Search pages, models, lessons and actions" placeholder="Search pages, models, lessons and actions" autocomplete="off" spellcheck="false"><button type="button" aria-label="Close">Esc</button></div><div class="commands" id="commands" role="listbox" aria-label="Results"></div>`;
  document.body.append(dialog);
  const input = dialog.querySelector('input');
  input.addEventListener('input', show);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pick(picked + (e.key === 'ArrowDown' ? 1 : -1)); }
    if (e.key === 'Enter' && shown[picked]) { e.preventDefault(); run(shown[picked]); }
  });
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(dialog); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) closeDialog(dialog); });
  dialog.querySelector('button').addEventListener('click', () => closeDialog(dialog));
}

export function openPalette(trigger) {
  if (!dialog) build();
  if (dialog.open) return;
  dialog.querySelector('input').value = '';
  openDialog(dialog, trigger);
  show();
}
