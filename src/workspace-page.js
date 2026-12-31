// The workspace: every project saved in this browser, and quick ways to everything else.
import { ask } from './ask-dialog.js';
import { downloadText } from './download.js';
import { buildSchool } from './blueprint.js';
import { element, showFilled } from './format.js';
import { listenToStart, showStart } from './getting-started.js';
import { listenToMenus, projectCard } from './project-card.js';
import { fileNameFor, fromFile, toFile } from './project-file.js';
import { openHistory } from './project-history.js';
import { showProject } from './project-view.js';
import { removeAllPictures, removePicturesOf } from './picture-store.js';
import { projects } from './store.js';
import { TEMPLATES, templatePicture } from './templates.js';
import { laterImage } from './thumbnail.js';
import { CAMPUS, campusImage, showLessons, showReports, showViewed } from './workspace-side.js';

const TITLE = document.title;
const FEW_TEMPLATES = 3; // the rest are in the gallery
const $ = (id) => document.getElementById(id);

const studentsIn = ({ blueprint }) => blueprint.spaces.reduce((sum, { students = 0 }) => sum + students, 0);
const ORDER = {
  recent: (a, b) => b.updatedAt - a.updatedAt,
  name: (a, b) => a.name.localeCompare(b.name),
  favorite: (a, b) => Boolean(b.favorite) - Boolean(a.favorite) || b.updatedAt - a.updatedAt,
  people: (a, b) => studentsIn(b) - studentsIn(a),
};

const actions = {
  go(id, page) {
    projects.open(id);
    location.href = page;
  },
  open(id) { location.hash = id; },
  favorite({ id }) { projects.setFavorite(id, !projects.get(id).favorite); },
  download(project) { downloadText(fileNameFor(project.name), toFile([project]), 'application/json'); },
  async rename({ id, name }) {
    const next = await ask({ title: 'Rename this project', value: name, ok: 'Save name' });
    if (next !== null) projects.rename(id, next);
    show(id);
  },
  duplicate({ id }) {
    const copy = projects.duplicate(id);
    if (opened()) location.hash = copy.id;
    else show(copy.id);
  },
  history(project) {
    openHistory(project, () => show(project.id));
  },
  async remove({ id, name }) {
    const yes = await ask({ title: `Delete ${name}?`, text: 'Its notes, pictures, reports and earlier versions go too. This can’t be undone.', ok: 'Delete it' });
    if (yes !== null) {
      projects.remove(id);
      await removePicturesOf(id).catch((error) => console.warn(error.message));
      if (opened()) { location.hash = ''; return; }
    }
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
    ...TEMPLATES.slice(0, count).map(({ id, name, create }) => preview(`explore.html#${id}`, name, laterImage(buildSchool(create().blueprint).school, name, templatePicture(id)))));
}

const opened = () => projects.get(location.hash.slice(1));

// Draw everything again. `id` is the project to put the keyboard back on.
function show(id) {
  const project = opened();
  $('project-view').hidden = !project;
  $('desk').hidden = Boolean(project);
  $('desk-top').hidden = Boolean(project);
  if (project) { showProject(project, actions); return; }
  document.title = TITLE;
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
  const yes = await ask({ title: 'Clear every project and report?', text: 'Notes and kept pictures go too. It can’t be undone. The sample buildings stay.', ok: 'Clear everything' });
  if (yes === null) return;
  projects.reset();
  await removeAllPictures().catch((error) => console.warn(error.message));
  show();
  $('start').querySelector('a').focus();
});
$('open-file').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const [file] = $('file').files;
  $('file').value = ''; // so the same file can be picked again
  if (!file) return;
  try {
    const found = fromFile(await file.text());
    const made = found.map((project) => projects.create(project));
    if (!projects.saved) throw new Error('This browser wouldn’t save it. Its storage may be full.');
    $('desk-note').textContent = made.length === 1 ? `${made[0].name} is in your workspace.` : `${made.length} projects are in your workspace.`;
    show(made.at(-1).id);
  } catch (error) {
    $('desk-note').textContent = error.message;
  }
});
// Opening a project changes the address, so Back and shared bookmarks work.
window.addEventListener('hashchange', () => {
  $('desk-note').textContent = '';
  show();
  window.scrollTo(0, 0);
  $(opened() ? 'project-name' : 'workspace-title').focus({ preventScroll: true });
});
$('search').addEventListener('input', () => showProjects(projects.all));
$('sort').addEventListener('change', () => showProjects(projects.all));
listenToStart();
listenToMenus();
show();
showLessons();
showFilled();
