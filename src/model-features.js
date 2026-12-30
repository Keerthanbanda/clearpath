// What the Model Explorer can point at. `at` is a place in the model.
import { CELL_METERS } from './school.js';

// The miniature is made up too. Its notes are about architecture, not drills.
export const MINIATURE_FEATURES = [
  { name: 'Bell tower', at: [4.15, 5.9, 3.1], text: 'You can see it from anywhere on campus, so it helps people know where they are. Architects call this a landmark.' },
  { name: 'Level front door', at: [0, 1, 2.6], text: 'The path and the floor inside are the same height. Someone using a wheelchair comes in the same way as everyone else.' },
  { name: 'Library', at: [-1.2, 2.3, 2.5], text: 'The glass front lets in daylight and shows what’s inside. The dark lines are frames that hold the panes.' },
  { name: 'Wide roof', at: [-3.6, 3.7, 4.2], text: 'The roof reaches past the wall and two wooden posts hold it up. It keeps sun and rain off the doors.' },
  { name: 'Classrooms on two floors', at: [-8.4, 2.6, -1.9], text: 'Upstairs rooms need stairs or a lift. ClearPath’s drill model only covers one floor, so this building can’t be used in a drill.' },
  { name: 'Gym', at: [8.2, 3.9, -1.9], text: 'A curved roof can cross a big room without posts in the middle. The high windows light the court.' },
  { name: 'Planted courtyard', at: [-8.4, 1.6, 2.9], text: 'A tree with a round bench. Outdoor places like this can be used for class, lunch or waiting.' },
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
