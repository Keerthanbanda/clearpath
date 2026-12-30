// What's on the classroom handouts. The answers to "Read a result" are worked out
// from a real run of the simulation, so they always match the chart.
import { formatTime } from './format.js';

export const VOCABULARY = [
  ['Evacuation', 'Leaving a building in an organized way.'],
  ['Drill', 'Practice, so that people know what to do before they need it.'],
  ['Assembly point', 'The place outside where a group meets and gets counted.'],
  ['Exit', 'A door that leads out of the building.'],
  ['Step-free', 'With no steps, so it works for wheels, crutches and strollers.'],
  ['Capacity', 'How many people a room or a door can handle.'],
  ['Bottleneck', 'A narrow place where people have to wait their turn.'],
  ['Flow', 'How many people pass a point each second.'],
  ['Simulation', 'A computer model that follows rules to imitate something real.'],
  ['Assumption', 'Something a model treats as true, even though real life may differ.'],
];

export const DESIGN_QUESTIONS = [
  { ask: 'Walk from this classroom to the nearest exit in your head. Where would steps, a heavy door or a narrow gap stop someone?', notes: 'Keep it to things everyone can see. Don’t write down or share a map of your real school.' },
  { ask: 'An alarm is only a sound. Who might miss it, and what else could tell them?', notes: 'Listen for flashing lights, a buddy, a vibrating pager or a text on a screen.' },
  { ask: 'Someone breaks a leg the week before a drill. What changes for them?', notes: 'Access needs can be temporary. The person should be part of deciding what helps.' },
  { ask: 'Redraw one of the sample buildings so that everybody can use the same exit. What did you have to change?', notes: 'There’s no single right answer. Ask what each choice costs and who it helps.' },
  { ask: 'Who should be in the room when a school writes its plan?', notes: 'Students with disabilities, families, staff, and the people trained to approve it.' },
];

const outAt = (points, seconds) => points.findLast((point) => point.seconds <= seconds)?.safe ?? 0;
const firstWhen = (points, isTrue) => points.find(isTrue)?.seconds ?? points.at(-1).seconds;

export function readingQuestions({ points, people, seconds }) {
  const checkAt = Math.round(seconds / 2);
  const half = firstWhen(points, ({ safe }) => safe >= people / 2);
  const last = people - outAt(points, checkAt);
  return [
    { ask: 'About when does the first person get out?', answer: `Around ${formatTime(firstWhen(points, ({ safe }) => safe > 0))}.` },
    { ask: 'About when is half the building out?', answer: `Around ${formatTime(half)}.` },
    { ask: `How many people are still inside at ${formatTime(checkAt)}?`, answer: `About ${last} of ${people}.` },
    { ask: 'Where is the line steepest? What are the doors doing then?', answer: 'The steepest part is when the most people leave each second. The doors are busy the whole time.' },
    { ask: 'Why is the line flat at the start?', answer: 'Nobody has reached an exit yet. People take time to notice the alarm and then walk.' },
    { ask: 'Name one thing a real crowd does that this line can’t show.', answer: 'People stop, turn back, help each other or don’t hear the alarm. Any of these is a good answer.' },
  ];
}
