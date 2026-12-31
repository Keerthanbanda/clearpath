// One sample building: its picture, what it's like and the ways to open it.
import { buildSchool } from './blueprint.js';
import { element } from './format.js';
import { pictureOf } from './thumbnail.js';

export const factsOf = (school) => {
  const students = school.rooms.reduce((sum, room) => sum + room.students, 0);
  return `${students} students, ${school.rooms.length} rooms, ${school.exits.length} exits`;
};

export function templateCard(template, i = 0) {
  const { school } = buildSchool(template.create().blueprint);
  const item = element('li', '', 'building');
  item.dataset.arrive = '';
  item.style.setProperty('--wait', `${i * 0.06}s`);
  const picture = Object.assign(element('img'), { src: pictureOf(school), alt: `3D model of the ${template.name}`, width: 640, height: 420 });
  const words = element('div');
  const open = Object.assign(element('a', 'Open model', 'button'), { href: `explore.html#${template.id}` });
  const run = Object.assign(element('a', 'Run a drill'), { href: `simulator.html?template=${template.id}&build` });
  open.setAttribute('aria-label', `Open the model: ${template.name}`);
  run.setAttribute('aria-label', `Run a drill: ${template.name}`);
  const ways = element('div', '', 'building-ways');
  ways.append(open, run);
  words.append(element('h3', template.name), element('p', template.about), element('small', factsOf(school), 'label'), ways);
  item.append(picture, words);
  return item;
}
