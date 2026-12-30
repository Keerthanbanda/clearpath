// Plain sentences about a comparison or a report. Every one follows from the
// settings and the measured numbers. None of them says which plan is best.
import { formatTime } from './format.js';
import { USUAL_ASSUMPTIONS } from './simulation.js';

const NOTICEABLE = 3; // seconds; less than this could just be the crowd
const FIRST_START = 4; // seconds before the first room starts walking
const WITHIN_ROOM = 2; // seconds between the first and last person in a room
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function assumptionsOf(assumptions = {}) {
  const { walkSpeed, reactionSpread, doorFlow } = { ...USUAL_ASSUMPTIONS, ...assumptions };
  return [
    `Most people walk at about ${walkSpeed.toFixed(1)} meters a second. Wheelchair users move at 0.8, which is our estimate.`,
    `People start walking ${FIRST_START} to ${reactionSpread + FIRST_START + WITHIN_ROOM} seconds after the alarm. Real drills can be much slower.`,
    `Up to ${doorFlow.toFixed(1)} people a second fit through each meter of door.`,
    'Everyone hears the alarm, stays calm and knows the exits. Nobody turns back.',
    'One floor, no smoke, and nobody needs help from someone else.',
  ];
}

const closedNames = ({ closedExits }, { exits }) => exits.filter(({ id }) => closedExits.includes(id)).map(({ name }) => name);

export function describeSetup(setup, building) {
  const closed = closedNames(setup, building);
  const { reactionSpread, doorFlow } = { ...USUAL_ASSUMPTIONS, ...setup.assumptions };
  return [
    closed.length ? `${closed.join(' and ')} closed` : 'Every exit open',
    ...(setup.fireCells?.length ? ['a practice fire in a hallway'] : []),
    ...(Object.keys(setup.plan ?? {}).length ? ['the saved exit plan'] : []),
    `slowest room starts after ${reactionSpread + FIRST_START} seconds`, `${doorFlow.toFixed(1)} people a second per meter of door`,
  ].join(', ');
}

export function observe([a, b], [first, second], building) {
  const notes = [];
  const change = Math.round(second.seconds) - Math.round(first.seconds);
  const [closedA, closedB] = [a, b].map((setup) => closedNames(setup, building).length);
  const fewer = closedA === closedB ? null : closedA > closedB ? 'A' : 'B';
  const quicker = Math.abs(change) < NOTICEABLE ? null : change > 0 ? 'A' : 'B';
  if (fewer && fewer === quicker) {
    notes.push(`Setup ${fewer} has fewer open exits and still empties sooner. People here pick the nearest exit, so closing one can move a crowd to a door with room to spare. That’s a pattern in this model, not advice to close a door.`);
  } else if (fewer && quicker) notes.push(`Setup ${fewer} has fewer open exits and takes longer. The same people share fewer doors.`);
  else if (fewer) notes.push('One setup has fewer open exits, but the time hardly changes. The other doors had room to spare.');
  const wheelchair = Math.round(second.stepFreeSeconds) - Math.round(first.stepFreeSeconds);
  if (Math.abs(wheelchair) >= NOTICEABLE) notes.push(`Wheelchair users are all out ${Math.abs(wheelchair)} seconds ${wheelchair > 0 ? 'later' : 'sooner'} in setup B.`);
  if (first.stranded !== second.stranded) {
    const [letter, stranded] = second.stranded > first.stranded ? ['B', second.stranded] : ['A', first.stranded];
    notes.push(`In setup ${letter}, ${plural(stranded, 'person').replace('persons', 'people')} had no way out in this model.`);
  }
  const average = Math.round(second.averageSeconds) - Math.round(first.averageSeconds);
  if (Math.sign(average) !== Math.sign(change) && Math.abs(average) >= NOTICEABLE && quicker) {
    notes.push(`The last person and the average person don’t agree: the average person gets out ${Math.abs(average)} seconds ${average > 0 ? 'later' : 'sooner'} in setup B.`);
  }
  return notes.length ? notes : [`The two setups finish within ${NOTICEABLE} seconds of each other, around ${formatTime(first.seconds)}. That’s too close to call with five crowds.`];
}
