// One project, up close: how its drawing became a model, the views and notes kept with it,
// and its drill reports. It opens inside the workspace at #p-..., so Back works as usual.
import { dayOf, element, formatTime, symbol } from './format.js';
import { downloadBlob } from './download.js';
import { mapPicture } from './map-picture.js';
import { keepNotes } from './project-notes.js';
import { picturesOf, removePicture } from './picture-store.js';
import { schoolOf } from './projects.js';
import { sketchOf } from './plan-sketch.js';
import { factsOf } from './template-card.js';
import { templatePicture } from './templates.js';
import { laterImage, pictureLater } from './thumbnail.js';

const $ = (id) => document.getElementById(id);
const PLAN = { width: 640, height: 420 };
let addresses = []; // of the kept pictures now on the page

const storyStep = (title, text, image) => {
  const item = element('li');
  image.alt ||= ''; // the words beside it say the same
  item.append(image, element('h3', title), element('p', text));
  return item;
};
const picture = (src) => Object.assign(element('img'), { src, alt: '', ...PLAN });

function crowdImage(school) {
  const image = picture(sketchOf(school));
  image.className = 'is-sketch';
  pictureLater(school, { people: true }).then((src) => Object.assign(image, { src, className: 'is-ready' })).catch((error) => console.warn(error.message));
  return image;
}

// Four steps, and none of them claims more than ClearPath knows.
function showStory({ reports, template }, school) {
  const [latest] = reports;
  const model = laterImage(school, '', template ? templatePicture(template) : null);
  model.alt = '';
  const drill = storyStep('The drill', latest ? `Everyone was out in ${formatTime(latest.exits.open.seconds)} with every exit open.` : 'People walk it for the first time when you run a drill.', crowdImage(school));
  $('story').replaceChildren(
    storyStep('The plan', `${school.rooms.length} rooms and ${school.exits.length} exits, seen from above.`, mapPicture(school, PLAN)),
    storyStep('Lines in space', 'The same lines, tilted. Nothing has been added yet.', picture(sketchOf(school))),
    storyStep('The model', 'Walls get one height, and desks are filled in. Both are guesses.', model), drill);
}

function keptItem({ id, picture: blob, words, savedAt }, name, again) {
  const item = element('li');
  const address = URL.createObjectURL(blob);
  addresses = [...addresses, address];
  const image = Object.assign(element('img'), { src: address, alt: `${name}, ${words}`, width: 640, height: 400 });
  const button = (label, icon, run) => {
    const node = Object.assign(element('button'), { type: 'button', onclick: run });
    node.setAttribute('aria-label', `${label}: ${words}, ${dayOf(savedAt)}`);
    node.append(symbol(icon));
    return node;
  };
  const caption = element('p');
  caption.append(element('b', words), element('small', dayOf(savedAt)));
  item.append(image, caption, button('Download', 'i-save', () => downloadBlob(`${name} ${words}.${blob.type.split('/')[1]}`, blob)),
    button('Remove', 'i-close', async () => { await removePicture(id); await again(); $('kept-title').focus(); }));
  return item;
}

async function showKept(project) {
  const kept = await picturesOf(project.id);
  addresses.forEach((address) => URL.revokeObjectURL(address));
  addresses = [];
  $('kept').replaceChildren(...kept.map((one) => keptItem(one, project.name, () => showKept(project))));
  $('no-kept').hidden = kept.length > 0;
}

function showReports({ id, reports }) {
  $('project-reports').replaceChildren(...reports.map((report) => {
    const item = element('li');
    item.append(Object.assign(element('a', report.name || `Report from ${dayOf(report.createdAt)}`), { href: `report.html?project=${id}&report=${report.id}` }),
      element('span', `Everyone out in ${formatTime(report.exits.open.seconds)}`, 'hint'));
    return item;
  }));
  $('no-project-reports').hidden = reports.length > 0;
  $('make-report').href = `report.html?project=${id}`;
}

function showFavorite({ name, favorite }) {
  $('project-favorite').setAttribute('aria-pressed', String(Boolean(favorite)));
  $('project-favorite').setAttribute('aria-label', `Favorite: ${name}`);
}

// `on` holds what the workspace does for each action. `again` draws this view once more.
export function showProject(project, on) {
  const { id, name, template, createdAt, updatedAt } = project;
  const school = schoolOf(project);
  document.title = `${name} | ClearPath`;
  $('project-name').textContent = name;
  $('project-facts').textContent = school ? factsOf(school) : 'The map needs a few fixes before it can stand up in 3D.';
  $('project-dates').textContent = `Started ${dayOf(createdAt)}. Changed ${dayOf(updatedAt)}.`;
  $('project-stage').replaceChildren(school ? laterImage(school, name, template ? templatePicture(template) : null) : element('p', 'Not finished yet', 'hint'));
  $('project-run').hidden = !school;
  $('project-run').href = `simulator.html?project=${id}`;
  $('project-look').hidden = !school;
  $('project-look').href = `explore.html#${template ?? id}`;
  $('project-edit').href = `studio.html?project=${id}`;
  $('story-section').hidden = !school;
  if (school) showStory(project, school);
  showReports(project);
  showFavorite(project);
  keepNotes({ box: $('project-notes'), note: $('notes-saved'), id });
  $('project-favorite').onclick = () => { on.favorite(project); showFavorite({ name, favorite: !project.favorite }); };
  const menu = { rename: on.rename, duplicate: on.duplicate, history: on.history, download: on.download, delete: on.remove };
  Object.entries(menu).forEach(([action, run]) => { $(`project-${action}`).onclick = () => run(project); });
  showKept(project);
}
