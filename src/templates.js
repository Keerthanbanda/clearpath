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

// One main hall, with a passage out to a reading terrace.
const library = () => fromCells({
  width: 72, height: 54,
  spaces: [
    ['Entrance hall', 'hallway', 0, 22, 72, 30], ['Terrace passage', 'hallway', 30, 30, 38, 54],
    ['Reading hall', 'shared', 0, 0, 42, 22, 60], ['Children’s corner', 'classroom', 42, 0, 72, 22, 22],
    ['Book stacks', 'shared', 0, 30, 30, 54, 25], ['Study room 1', 'small', 38, 30, 52, 42, 4],
    ['Study room 2', 'small', 38, 42, 52, 54, 4], ['Media lab', 'classroom', 52, 30, 72, 54, 24],
  ],
  doors: [[20, 22, 2], [56, 22, 1], [15, 30, 2], [38, 36, 1], [38, 48, 1], [62, 30, 1]],
  exits: [['Front door', 0, 26, 2, true], ['Garden door', 72, 26, 2, false], ['Terrace door', 34, 54, 2, true]],
});

// Two long halls joined by a commons, like a small college building.
const university = () => fromCells({
  width: 110, height: 80,
  spaces: [
    ['North hall', 'hallway', 0, 20, 110, 28], ['South hall', 'hallway', 0, 52, 110, 60], ['Commons', 'hallway', 44, 28, 66, 52],
    ['Lecture hall A', 'shared', 0, 0, 36, 20, 80], ['Seminar 1', 'classroom', 36, 0, 58, 20, 20],
    ['Seminar 2', 'classroom', 58, 0, 80, 20, 20], ['Lecture hall B', 'shared', 80, 0, 110, 20, 70],
    ['Library', 'shared', 0, 28, 44, 52, 50], ['Science labs', 'shared', 66, 28, 110, 52, 40],
    ['Art studio', 'classroom', 0, 60, 30, 80, 24], ['Office', 'small', 30, 60, 42, 72, 2],
    ['Seminar 3', 'classroom', 42, 60, 66, 80, 22], ['Computer lab', 'shared', 66, 60, 110, 80, 36],
  ],
  doors: [[18, 20, 2], [47, 20, 1], [69, 20, 1], [95, 20, 2], [22, 28, 2], [22, 52, 1], [88, 28, 1], [88, 52, 1], [15, 60, 1], [36, 60, 1], [54, 60, 1], [88, 60, 2]],
  exits: [['Northwest door', 0, 24, 2, true], ['Northeast door', 110, 24, 2, false], ['Southwest door', 0, 56, 2, false], ['Southeast door', 110, 56, 2, true]],
});

const classroomBuilding = () => fromCells({
  width: 48, height: 34,
  spaces: [
    ['Hallway', 'hallway', 0, 14, 48, 20],
    ['Classroom 1', 'classroom', 0, 0, 24, 14, 20], ['Classroom 2', 'classroom', 24, 0, 48, 14, 20],
    ['Classroom 3', 'classroom', 0, 20, 24, 34, 20], ['Teachers’ room', 'small', 24, 20, 36, 34, 2], ['Quiet room', 'small', 36, 20, 48, 34, 2],
  ],
  doors: [[12, 14, 1], [36, 14, 1], [12, 20, 1], [30, 20, 1], [42, 20, 1]],
  exits: [['Front door', 0, 17, 2, true], ['Back door', 48, 17, 2, false]],
});

export const BUILDING_TYPES = ['School', 'Community', 'Library and arts'];
export const TEMPLATES = [
  { id: 'school', type: 'School', name: 'Modern school', about: 'Four exits around a ring of hallways', create: () => blueprintFromSchool(createSampleSchool()) },
  { id: 'library', type: 'Library and arts', name: 'Community library', about: 'One main hall and a way out to the terrace', create: library },
  { id: 'learning-center', type: 'Library and arts', name: 'Creative learning center', about: 'One hallway with a door at each end', create: learningCenter },
  { id: 'university', type: 'School', name: 'University building', about: 'Two long halls that meet in a commons', create: university },
  { id: 'pavilion', type: 'Community', name: 'Accessible community center', about: 'A garden hall with a step-free door on every side', create: pavilion },
  { id: 'community-center', type: 'Community', name: 'Arts and community center', about: 'Everything opens onto a central atrium', create: communityCenter },
  { id: 'classroom-building', type: 'School', name: 'Small classroom building', about: 'Three classrooms, two doors, one short hallway', create: classroomBuilding },
];

export const templateById = (id) => TEMPLATES.find((template) => template.id === id);

// The pictures of the gallery's own buildings, made by tools/gallery-pictures.mjs.
export const templatePicture = (id, { small = false } = {}) => `models/gallery/${id}${small ? '-small' : ''}.webp`;
