// The workspace: every project saved in this browser, and quick ways to everything else.
import { ask } from './ask-dialog.js';
import { buildSchool } from './blueprint.js';
import { element } from './format.js';
import { listenToStart, showStart } from './getting-started.js';
import { listenToMenus, projectCard } from './project-card.js';
import { openHistory } from './project-history.js';
import { projects } from './store.js';
import { TEMPLATES } from './templates.js';
import { laterImage } from './thumbnail.js';
import { CAMPUS, campusImage, showLessons, showReports, showViewed } from './workspace-side.js';

const FEW_TEMPLATES = 3; // the rest are in the gallery
const $ = (id) => document.getElementById(id);

const studentsIn = ({ blueprint }) => blueprint.spaces.reduce((sum, { students = 0 }) => sum + students, 0);
const ORDER = {
  recent: (a, b) => b.updatedAt - a.updatedAt,
  name: (a, b) => a.name.localeCompare(b.name),
  people: (a, b) => studentsIn(b) - studentsIn(a),
};

const actions = {
  go(id, page) {
    projects.open(id);
    location.href = page;
  },
  async rename({ id, name }) {
    const next = await ask({ title: 'Rename this project', value: name, ok: 'Save name' });
    if (next !== null) projects.rename(id, next);
    show(id);
  },
  duplicate({ id }) {
    show(projects.duplicate(id).id);
  },
  history(project) {
    openHistory(project, () => show(project.id));
  },
  async remove({ id, name }) {
    const yes = await ask({ title: `Delete ${name}?`, text: 'Its reports and earlier versions go too. This can’t be undone.', ok: 'Delete it' });
    if (yes !== null) projects.remove(id);
    show(id);
  },
};

function showProjects(all) {
  const text = $('search').value.trim().toLowerCase();
  const found = all.filter(({ name }) => name.toLowerCase().includes(text)).sort(ORDER[$('sort').value]);
  $('find-models').hidden = all.length < 2;
  $('none-found').hidden = found.length > 0 || all.length === 0;
  $('projects').replaceChildren(...found.map((project) => projectCard(project, actions)));
  // The newest project gets the most room, unless the list has been changed by hand.
  $('projects').classList.toggle('has-latest', text === '' && $('sort').value === 'recent');
}

// A new visitor sees every building, and later just a few.
function showPreviews(count) {
  if ($('previews').childElementCount === count + 1) return;
  $('previews').replaceChildren(preview(`explore.html#${CAMPUS.id}`, CAMPUS.name, campusImage()),
    ...TEMPLATES.slice(0, count).map(({ id, name, create }) => preview(`explore.html#${id}`, name, laterImage(buildSchool(create().blueprint).school, name))));
}

// Draw everything again. `id` is the project to put the keyboard back on.
function show(id) {
  const all = projects.all;
  $('projects-section').hidden = all.length === 0;
  $('reset-data').hidden = all.length === 0;
  showStart(all.length > 0);
  showProjects(all);
  showReports(all);
  showViewed();
  showPreviews(all.length > 0 ? FEW_TEMPLATES : TEMPLATES.length);
  if (!id) return;
  const card = document.querySelector(`.project[data-id="${CSS.escape(id)}"]`) ?? document.querySelector('.project');
  (card?.querySelector('summary') ?? $('start').querySelector('a')).focus();
}

function preview(href, name, image) {
  const item = element('li');
  const link = Object.assign(element('a'), { href });
  image.alt = '';
  link.append(image, element('span', name));
  item.append(link);
  return item;
}

$('reset-data').addEventListener('click', async () => {
  const yes = await ask({ title: 'Clear every project and report?', text: 'This empties your workspace in this browser. It can’t be undone. The sample buildings stay.', ok: 'Clear everything' });
  if (yes === null) return;
  projects.reset();
  show();
  $('start').querySelector('a').focus();
});
$('search').addEventListener('input', () => showProjects(projects.all));
$('sort').addEventListener('change', () => showProjects(projects.all));
listenToStart();
listenToMenus();
show();
showLessons();
