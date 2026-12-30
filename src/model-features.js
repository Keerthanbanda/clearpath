// What the Model Explorer can point at. `at` is a place in the model.
import { CELL_METERS } from './school.js';

// The pavilion is made up too. Its features are about architecture, not drills.
export const PAVILION_FEATURES = [
  { name: 'The tree in the middle', at: [0.5, 5.4, -0.6], text: 'The whole building curves around one tree. It’s easy to see from both floors, so it helps people know where they are.' },
  { name: 'Opening in the roof', at: [0.6, 9.4, -1.2], text: 'The roof has an oval opening above the tree. It lets daylight and rain reach the roots.' },
  { name: 'Wooden steps', at: [-0.6, 0.8, 1.4], text: 'Wide steps to sit on, like a small theater. They work for a class, a talk or lunch. Someone using a wheelchair can’t climb them, so they shouldn’t be the only way through.' },
  { name: 'Curved glass', at: [-5.4, 1.7, 2.2], text: 'Glass rooms let you see who’s inside and what’s happening in the hall. The dark lines are frames that hold the panes.' },
  { name: 'Upper terrace', at: [-3.6, 3.9, 0.6], text: 'A walkway with a glass railing joins both upstairs rooms.' },
  { name: 'Roof garden', at: [-5.4, 7.4, -1.6], text: 'Soil and plants on a roof keep the rooms below cooler and soak up rain.' },
];

const metersOf = ({ w, h }) => (Math.max(w, h) * CELL_METERS).toFixed(1);
const middle = ({ x, y, w, h }) => ({ x: x + w / 2, y: y + h / 2 });
const biggest = (items, size) => items.reduce((most, item) => (size(item) > size(most) ? item : most));

// Facts read straight from the building's own map.
export function featuresOf(school) {
  const { rooms, hallways, exits } = school;
  const busiest = biggest(rooms, (room) => room.students);
  const hall = biggest(hallways, (h) => h.w * h.h);
  const features = [
    { name: busiest.name, at: middle(busiest), text: `The room with the most people: ${busiest.students} students. When they all leave together, a line can form at the door.` },
    { name: hall.name, at: middle(hall), text: `The largest hallway, ${(Math.min(hall.w, hall.h) * CELL_METERS).toFixed(1)} meters wide. Everyone from the rooms beside it shares this space.` },
  ];
  return [...features, ...exits.map((exit) => ({
    name: exit.name, at: middle(exit),
    text: `${metersOf(exit)} meters wide. ${exit.stepFree ? 'There are no steps, so everyone can use it.' : 'It has steps, so someone using a wheelchair needs a different exit.'}`,
  }))];
}
