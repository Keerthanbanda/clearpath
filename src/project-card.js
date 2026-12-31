// One saved project in the workspace: its picture, a way in, and a small menu.
import { buildSchool } from './blueprint.js';
import { dayOf, element, symbol } from './format.js';
import { factsOf } from './template-card.js';
import { laterImage } from './thumbnail.js';

const pictures = new Map(); // project version -> image, so nothing is drawn twice

function pictureFor({ id, updatedAt, name }, school) {
  const key = `${id}-${updatedAt}`;
  if (!pictures.has(key)) pictures.set(key, laterImage(school, name));
  return pictures.get(key);
}

function button(text, onClick, label) {
  const node = element('button', text);
  node.type = 'button';
  if (label) node.setAttribute('aria-label', label);
  node.addEventListener('click', onClick);
  return node;
}

function menu(project, actions) {
  const box = element('details', '', 'card-menu');
  const summary = element('summary');
  summary.setAttribute('aria-label', `More for ${project.name}`);
  summary.append(symbol('i-more'));
  const list = element('div');
  list.append(...actions.map(([text, act]) => button(text, () => { box.open = false; summary.focus(); act(project); }, `${text}: ${project.name}`)));
  box.append(summary, list);
  return box;
}

// `on` holds what the workspace does for each action.
export function projectCard(project, on) {
  const { school } = buildSchool(project.blueprint);
  const item = element('li', '', 'project');
  item.dataset.id = project.id;
  const open = () => on.open(project.id);
  const picture = button('', open, `Open ${project.name}`);
  picture.className = 'project-picture';
  picture.append(school ? pictureFor(project, school) : element('span', 'Not finished yet', 'hint'));

  const star = button('', () => { on.favorite(project); star.setAttribute('aria-pressed', String(!project.favorite)); }, `Favorite: ${project.name}`);
  star.className = 'favorite';
  star.setAttribute('aria-pressed', String(Boolean(project.favorite)));
  star.append(symbol('i-star'));

  const words = element('div', '', 'project-words');
  words.append(element('h3', project.name),
    element('p', school ? factsOf(school) : 'The map needs a few fixes', 'hint'),
    element('p', `Changed ${dayOf(project.updatedAt)}`, 'label'));
  const tools = element('div', '', 'project-tools');
  const actions = [['Edit map', () => on.go(project.id, 'studio.html')], ['Rename', on.rename], ['Duplicate', on.duplicate], ['Earlier versions', on.history], ['Download', on.download], ['Delete', on.remove]];
  tools.append(button('Open project', open, `Open project: ${project.name}`),
    button(school ? 'Run a drill' : 'Finish map', () => on.go(project.id, school ? 'simulator.html' : 'studio.html'), `${school ? 'Run a drill in' : 'Finish the map of'} ${project.name}`), menu(project, actions));
  item.append(picture, star, words, tools);
  return item;
}

// A menu closes with Escape, or with a click anywhere else.
export function listenToMenus() {
  const openMenus = () => [...document.querySelectorAll('.card-menu[open]')];
  document.addEventListener('click', (e) => openMenus().forEach((box) => { if (!box.contains(e.target)) box.open = false; }));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    openMenus().forEach((box) => { box.open = false; box.querySelector('summary').focus(); });
  });
}
