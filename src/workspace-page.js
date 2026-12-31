// The workspace: every model saved in this browser.
import { buildSchool } from './blueprint.js';
import { element, formatTime } from './format.js';
import { closeDialog, openDialog } from './fx-dialog.js';
import { ACTIVITIES } from './activities.js';
import { LESSONS } from './lessons.js';
import { finishedLessons } from './progress.js';
import { projects } from './store.js';
import { TEMPLATES } from './templates.js';
import { pictureOf } from './thumbnail.js';
import { openWelcome, welcomeFirstVisit } from './welcome.js';

const ALL_LESSONS = [...ACTIVITIES, ...LESSONS];

const MOST_REPORTS = 5;
const $ = (id) => document.getElementById(id);
const pictures = new Map(); // project version -> picture, so nothing is drawn twice
const dayOf = (time) => new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function pictureFor(key, blueprint) {
  if (!pictures.has(key)) {
    const { school } = buildSchool(blueprint);
    pictures.set(key, school && { src: pictureOf(school), school });
  }
  return pictures.get(key);
}

const factsOf = (school) => {
  const students = school.rooms.reduce((sum, room) => sum + room.students, 0);
  return `${students} students, ${school.rooms.length} rooms, ${school.exits.length} exits`;
};

function image(src, name) {
  return Object.assign(document.createElement('img'), { src, alt: `3D model of ${name}`, width: 640, height: 420 });
}

// One dialog for both naming and confirming. Resolves to null when cancelled.
function ask({ title, text = '', value, ok }) {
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

function go(id, page) {
  projects.open(id);
  location.href = page;
}

function button(text, onClick, label) {
  const node = element('button', text);
  node.type = 'button';
  if (label) node.setAttribute('aria-label', label);
  node.addEventListener('click', onClick);
  return node;
}

function projectItem(project) {
  const item = element('li', '', 'project');
  const picture = pictureFor(`${project.id}-${project.updatedAt}`, project.blueprint);
  const open = button('', () => go(project.id, picture ? 'simulator.html' : 'studio.html'), `Open ${project.name}`);
  open.className = 'project-picture';
  open.dataset.tilt = '';
  open.append(picture ? image(picture.src, project.name) : element('p', 'Not finished yet', 'hint'));

  const words = element('div', '', 'project-words');
  words.append(element('h3', project.name),
    element('p', `${picture ? factsOf(picture.school) : 'Needs a few fixes'}. Changed ${dayOf(project.updatedAt)}`, 'hint'));
  const tools = element('div', '', 'project-tools');
  tools.append(
    button('Edit map', () => go(project.id, 'studio.html'), `Edit the map of ${project.name}`),
    button('Rename', async () => {
      const name = await ask({ title: 'Rename this model', value: project.name, ok: 'Save name' });
      if (name !== null) projects.rename(project.id, name);
      show();
    }, `Rename ${project.name}`),
    button('Duplicate', () => { projects.duplicate(project.id); show(); }, `Duplicate ${project.name}`),
    button('Delete', async () => {
      const yes = await ask({ title: `Delete ${project.name}?`, text: 'Its reports go too. This can’t be undone.', ok: 'Delete it' });
      if (yes !== null) projects.remove(project.id);
      show();
    }, `Delete ${project.name}`),
  );
  item.append(open, words, tools);
  return item;
}

function showTemplates() {
  $('templates').replaceChildren(...TEMPLATES.map((template, i) => {
    const { src, school } = pictureFor(template.id, template.create().blueprint);
    const item = element('li');
    item.dataset.arrive = '';
    item.style.setProperty('--wait', `${i * 0.08}s`);
    const link = element('a');
    link.href = `simulator.html?template=${template.id}&build`;
    link.dataset.tilt = '';
    link.append(image(src, template.name), element('strong', template.name),
      element('span', template.about), element('small', factsOf(school), 'label'));
    item.append(link);
    return item;
  }));
}

function showReports(all) {
  const reports = all.flatMap((project) => project.reports.map((report) => ({ ...report, project })))
    .sort((a, b) => b.createdAt - a.createdAt).slice(0, MOST_REPORTS);
  $('no-reports').hidden = reports.length > 0;
  $('recent-reports').replaceChildren(...reports.map((report) => {
    const item = element('li');
    const link = element('a', report.name || report.project.name);
    link.href = `report.html?project=${report.project.id}&report=${report.id}`;
    item.append(link, element('span', `Everyone out in ${formatTime(report.exits.open.seconds)}`), element('span', dayOf(report.createdAt), 'label'));
    return item;
  }));
}

// The big picture at the top is a way straight into a model.
function setTop(page, text, school, name) {
  $('resume').href = page;
  $('resume-picture').href = page;
  $('resume-text').textContent = text;
  $('resume-picture').hidden = !school;
  if (school) $('resume-picture').replaceChildren(image(pictureOf(school, { width: 900, height: 560, people: true }), name));
}

function showResume({ name, blueprint }) {
  const { school } = buildSchool(blueprint);
  if (school) setTop('simulator.html', `Resume ${name}`, school, name);
  else setTop('studio.html', `Finish ${name}`, null, name); // an unfinished map can't be simulated
}

function showFirstVisit() {
  const [sample] = TEMPLATES;
  setTop(`simulator.html?template=${sample.id}&build`, 'Open a sample building', buildSchool(sample.create().blueprint).school, sample.name);
}

function showLessons() {
  const finished = finishedLessons();
  const left = ALL_LESSONS.filter(({ id }) => !finished.has(id));
  $('lessons-done').textContent = `${ALL_LESSONS.length - left.length} of ${ALL_LESSONS.length} finished`;
  $('lessons-bar').max = ALL_LESSONS.length;
  $('lessons-bar').value = ALL_LESSONS.length - left.length;
  const [next] = left.length > 0 ? left : ALL_LESSONS;
  $('next-lesson').href = `learn.html#${next.id}`;
  $('next-lesson').textContent = left.length > 0 ? `Next: ${next.title}` : 'Go through them again';
}

const studentsIn = ({ blueprint }) => blueprint.spaces.reduce((sum, { students = 0 }) => sum + students, 0);
const ORDER = {
  recent: (a, b) => b.updatedAt - a.updatedAt,
  name: (a, b) => a.name.localeCompare(b.name),
  people: (a, b) => studentsIn(b) - studentsIn(a),
};

function showProjects(all) {
  const text = $('search').value.trim().toLowerCase();
  const found = all.filter(({ name }) => name.toLowerCase().includes(text)).sort(ORDER[$('sort').value]);
  $('find-models').hidden = all.length < 2;
  $('none-found').hidden = found.length > 0 || all.length === 0;
  $('projects').replaceChildren(...found.map(projectItem));
}

function show() {
  const all = projects.all;
  $('empty').hidden = all.length > 0;
  $('reset-data').hidden = all.length === 0;
  showProjects(all);
  document.querySelector('main').classList.toggle('first-visit', all.length === 0);
  if (all.length > 0) showResume(projects.current);
  else showFirstVisit();
  showReports(all);
}

$('reset-data').addEventListener('click', async () => {
  const yes = await ask({ title: 'Clear every model and report?', text: 'This empties ClearPath in this browser. It can’t be undone. The sample buildings stay.', ok: 'Clear everything' });
  if (yes !== null) projects.reset();
  show();
});
$('search').addEventListener('input', () => showProjects(projects.all));
$('sort').addEventListener('change', () => showProjects(projects.all));
showTemplates();
showLessons();
show();
$('show-welcome').addEventListener('click', (e) => openWelcome(e.currentTarget));
welcomeFirstVisit();
import('./motion.js').then(({ watchArrivals }) => watchArrivals());
