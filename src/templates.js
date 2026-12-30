// The made-up buildings everyone can start from. None of them is real.
import { CELL_METERS, createSampleSchool } from './school.js';

const PIXELS_PER_CELL = 10; // blueprints are measured in picture pixels
const MARGIN = 60;
const px = (cells) => cells * PIXELS_PER_CELL + MARGIN;

// Describe a building in grid cells, wall to wall.
function fromCells({ width, height, spaces, doors, exits }) {
  return {
    size: { width: px(width) + MARGIN, height: px(height) + MARGIN },
    blueprint: {
      metersPerPixel: CELL_METERS / PIXELS_PER_CELL,
      spaces: spaces.map(([name, kind, left, top, right, bottom, students = 0], i) => ({
        id: `space-${i}`, name, kind, students,
        left: px(left), top: px(top), right: px(right), bottom: px(bottom),
      })),
      doors: doors.map(([x, y, meters], i) => ({ id: `door-${i}`, x: px(x), y: px(y), meters })),
      exits: exits.map(([name, x, y, meters, stepFree], i) =>
        ({ id: `exit-${i}`, name, x: px(x), y: px(y), meters, stepFree })),
    },
  };
}

// The same school the tests use, turned back into an editable blueprint.
export function blueprintFromSchool(school) {
  const middle = ({ x, y, w, h }) => ({ x: px(x + (w - 1) / 2), y: px(y + (h - 1) / 2) });
  const space = (item, i, kind) => ({
    id: `space-${kind === 'hallway' ? 'h' : 'r'}${i}`, name: item.name, kind, students: item.students ?? 0,
    left: px(item.x - 1), top: px(item.y - 1), right: px(item.x + item.w), bottom: px(item.y + item.h),
  });
  const meters = ({ w, h }) => Math.max(w, h) * CELL_METERS;
  return {
    size: { width: px(school.width) + MARGIN, height: px(school.height) + MARGIN },
    blueprint: {
      metersPerPixel: CELL_METERS / PIXELS_PER_CELL,
      spaces: [
        ...school.hallways.map((hall, i) => space(hall, i, 'hallway')),
        ...school.rooms.map((room, i) => space(room, i, room.students > 28 || room.w > 17 ? 'shared' : 'classroom')),
      ],
      doors: school.rooms.flatMap((room) => room.doors)
        .map((door, i) => ({ id: `door-${i}`, ...middle(door), meters: meters(door) })),
      exits: school.exits.map((exit) =>
        ({ id: exit.id, name: exit.name, ...middle(exit), meters: meters(exit), stepFree: exit.stepFree })),
    },
  };
}

const learningCenter = () => fromCells({
  width: 64, height: 46,
  spaces: [
    ['Hallway', 'hallway', 0, 18, 64, 26],
    ['Studio A', 'classroom', 0, 0, 20, 18, 22], ['Studio B', 'classroom', 20, 0, 40, 18, 22],
    ['Reading room', 'classroom', 40, 0, 64, 18, 18],
    ['Workshop', 'shared', 0, 26, 28, 46, 30], ['Office', 'small', 28, 26, 42, 38, 2],
  ],
  doors: [[10, 18, 1], [30, 18, 1], [52, 18, 1], [14, 26, 2], [35, 26, 1]],
  exits: [['Front door', 0, 22, 2, true], ['Garden door', 64, 22, 2, false]],
});

const communityCenter = () => fromCells({
  width: 88, height: 66,
  spaces: [
    ['Atrium', 'hallway', 26, 20, 62, 48],
    ['West wing', 'hallway', 0, 30, 26, 38], ['East wing', 'hallway', 62, 30, 88, 38],
    ['Theater', 'shared', 26, 0, 62, 20, 80],
    ['Dance studio', 'classroom', 0, 10, 26, 30, 24], ['Art room', 'classroom', 0, 38, 26, 58, 24],
    ['Child care', 'classroom', 62, 10, 88, 30, 20], ['Meeting room', 'classroom', 62, 38, 88, 58, 26],
    ['Café', 'shared', 26, 48, 62, 66, 45],
  ],
  doors: [[36, 20, 2], [52, 20, 2], [13, 30, 1], [13, 38, 1], [75, 30, 1], [75, 38, 1], [44, 48, 2]],
  exits: [['West door', 0, 34, 2, true], ['East door', 88, 34, 2, true], ['Café door', 44, 66, 2, false]],
});

// Rooms around a garden hall, with a step-free door on every side.
const pavilion = () => fromCells({
  width: 80, height: 60,
  spaces: [
    ['Garden hall', 'hallway', 22, 18, 58, 42],
    ['North passage', 'hallway', 36, 0, 44, 18], ['South passage', 'hallway', 36, 42, 44, 60],
    ['West passage', 'hallway', 0, 26, 22, 34], ['East passage', 'hallway', 58, 26, 80, 34],
    ['Story room', 'classroom', 14, 0, 36, 18, 20], ['Music room', 'classroom', 44, 0, 66, 18, 24],
    ['Maker space', 'shared', 14, 42, 36, 60, 32], ['Study hall', 'shared', 44, 42, 66, 60, 36],
  ],
  doors: [[29, 18, 2], [51, 18, 2], [29, 42, 2], [51, 42, 2]],
  exits: [['North door', 40, 0, 2, true], ['South door', 40, 60, 2, true], ['West door', 0, 30, 2, true], ['East door', 80, 30, 2, true]],
});

export const TEMPLATES = [
  { id: 'school', name: 'Single-floor school', about: 'Four exits around a ring of hallways', create: () => blueprintFromSchool(createSampleSchool()) },
  { id: 'learning-center', name: 'Small learning center', about: 'One hallway with a door at each end', create: learningCenter },
  { id: 'community-center', name: 'Community center', about: 'Everything opens onto a central atrium', create: communityCenter },
  { id: 'pavilion', name: 'Community learning pavilion', about: 'A garden hall with a step-free door on every side', create: pavilion },
];

export const templateById = (id) => TEMPLATES.find((template) => template.id === id);
