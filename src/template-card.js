// One sample building in the gallery: its model on a stand, and the ways to open it.
import { buildSchool } from './blueprint.js';
import { element } from './format.js';
import { templatePicture } from './templates.js';
import { laterImage } from './thumbnail.js';

export const factsOf = (school) => {
  const students = school.rooms.reduce((sum, room) => sum + room.students, 0);
  return `${students} students, ${school.rooms.length} rooms, ${school.exits.length} exits`;
};

export function templateCard(template) {
  const { school } = buildSchool(template.create().blueprint);
  const item = element('li', '', 'building');
  // The button below goes to the same place, so the picture isn't announced twice.
  const stand = Object.assign(element('a', '', 'stand'), { href: `explore.html#${template.id}`, tabIndex: -1 });
  stand.setAttribute('aria-hidden', 'true');
  stand.append(laterImage(school, template.name, templatePicture(template.id)), element('span', factsOf(school), 'plaque'));
  const words = element('div');
  const open = Object.assign(element('a', 'Look around', 'button'), { href: `explore.html#${template.id}` });
  const run = Object.assign(element('a', 'Run a drill'), { href: `simulator.html?template=${template.id}&build` });
  open.setAttribute('aria-label', `Look around: ${template.name}`);
  run.setAttribute('aria-label', `Run a drill: ${template.name}`);
  const ways = element('div', '', 'building-ways');
  ways.append(open, run);
  words.append(element('h2', template.name), element('p', template.about), element('small', factsOf(school), 'visually-hidden'), ways);
  item.append(stand, words);
  return item;
}
