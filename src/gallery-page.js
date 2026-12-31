// The gallery: every made-up building, by type.
import { startCampusViews } from './campus-views.js';
import { element, showFilled } from './format.js';
import { templateCard } from './template-card.js';
import { BUILDING_TYPES, TEMPLATES } from './templates.js';

const ALL = 'All';
const $ = (id) => document.getElementById(id);
const [campus] = $('buildings').children; // already on the page
const cards = [{ type: campus.dataset.type, card: campus }, ...TEMPLATES.map((template) => ({ type: template.type, card: templateCard(template) }))];

function show(type) {
  cards.forEach((item) => { item.card.hidden = type !== ALL && item.type !== type; });
  $('shown').textContent = `${cards.filter(({ card }) => !card.hidden).length} buildings shown`;
}

$('types').append(...[ALL, ...BUILDING_TYPES].map((type, i) => {
  const label = element('label');
  const input = Object.assign(element('input'), { type: 'radio', name: 'type', value: type, checked: i === 0 });
  input.addEventListener('change', () => show(type));
  label.append(input, element('span', type));
  return label;
}));
$('buildings').append(...cards.slice(1).map(({ card }) => card));
startCampusViews(campus);
showFilled();
