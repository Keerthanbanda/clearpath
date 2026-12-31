// The side of the workspace: lessons, models seen lately and reports.
import { ACTIVITIES } from './activities.js';
import { buildSchool } from './blueprint.js';
import { dayOf, element, formatTime } from './format.js';
import { LESSONS } from './lessons.js';
import { finishedLessons } from './progress.js';
import { recentModels } from './recent-models.js';
import { projects } from './store.js';
import { templateById, templatePicture } from './templates.js';
import { laterImage } from './thumbnail.js';

const ALL_LESSONS = [...ACTIVITIES, ...LESSONS];
const MOST_REPORTS = 4;
const MOST_VIEWED = 4;
export const CAMPUS = { id: 'miniature', name: 'ClearPath campus', picture: 'models/miniature/studio-00.webp' };
const $ = (id) => document.getElementById(id);

export const campusImage = () => Object.assign(element('img'), { src: CAMPUS.picture, alt: 'Miniature of a made-up school', width: 1280, height: 800 });

export function showLessons() {
  const finished = finishedLessons();
  const left = ALL_LESSONS.filter(({ id }) => !finished.has(id));
  const done = ALL_LESSONS.length - left.length;
  $('lessons-done').textContent = `${done} of ${ALL_LESSONS.length} lessons finished`;
  $('lesson-ticks').replaceChildren(...ALL_LESSONS.map(({ id, title }) => {
    const item = element('li', finished.has(id) ? title : `${title}, not finished`);
    item.className = finished.has(id) ? 'done' : '';
    item.title = item.textContent;
    return item;
  }));
  const [next] = left.length > 0 ? left : ALL_LESSONS;
  $('next-lesson').href = `learn.html#${next.id}`;
  $('next-lesson').textContent = left.length > 0 ? `Next: ${next.title}` : 'Go through them again';
}

// A model seen lately may have been deleted since, so each one is looked up again.
function viewedItem(id) {
  const model = templateById(id)?.create() ?? projects.get(id);
  const name = id === CAMPUS.id ? CAMPUS.name : templateById(id)?.name ?? model?.name;
  const { school } = model ? buildSchool(model.blueprint) : {};
  if (!school && id !== CAMPUS.id) return null;
  const item = element('li');
  const link = Object.assign(element('a'), { href: `explore.html#${id}` });
  const picture = school ? laterImage(school, name, templateById(id) ? templatePicture(id) : null) : campusImage();
  picture.alt = ''; // the name is right next to it
  link.append(picture, element('span', name));
  item.append(link);
  return item;
}

export function showViewed() {
  const items = recentModels().map(viewedItem).filter(Boolean).slice(0, MOST_VIEWED);
  $('no-viewed').hidden = items.length > 0;
  $('viewed').replaceChildren(...items);
}

export function showReports(all) {
  const reports = all.flatMap((project) => project.reports.map((report) => ({ ...report, project })))
    .sort((a, b) => b.createdAt - a.createdAt).slice(0, MOST_REPORTS);
  $('no-reports').hidden = reports.length > 0;
  $('recent-reports').replaceChildren(...reports.map((report) => {
    const item = element('li');
    const link = element('a', report.name || report.project.name);
    link.href = `report.html?project=${report.project.id}&report=${report.id}`;
    item.append(link, element('span', `Everyone out in ${formatTime(report.exits.open.seconds)}, ${dayOf(report.createdAt)}`, 'hint'));
    return item;
  }));
}
