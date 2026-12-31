// The gallery: every made-up building, by type.
import { element } from './format.js';
import { templateCard } from './template-card.js';
import { BUILDING_TYPES, TEMPLATES } from './templates.js';

const ALL = 'All';
const $ = (id) => document.getElementById(id);
const cards = TEMPLATES.map((template, i) => ({ type: template.type, card: templateCard(template, i) }));

function show(type) {
  cards.forEach((item) => { item.card.hidden = type !== ALL && item.type !== type; });
  const count = cards.filter(({ card }) => !card.hidden).length;
  $('shown').textContent = `${count} buildings shown`;
}

$('types').append(...[ALL, ...BUILDING_TYPES].map((type, i) => {
  const label = element('label');
  const input = Object.assign(element('input'), { type: 'radio', name: 'type', value: type, checked: i === 0 });
  input.addEventListener('change', () => show(type));
  label.append(input, element('span', type));
  return label;
}));
$('buildings').replaceChildren(...cards.map(({ card }) => card));
import('./motion.js').then(({ watchArrivals }) => watchArrivals());
