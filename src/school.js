// A made-up school, described on a grid. One cell is 0.5 m x 0.5 m.
export const CELL_METERS = 0.5;
export const WALL = 0;
export const FLOOR = 1;
export const DOOR = 2;
export const EXIT = 3;

const WIDTH = 132;
const HEIGHT = 74;

// x, y are the top-left cell; w, h are sizes in cells.
const HALLWAYS = [
  { name: 'North hallway', x: 1, y: 19, w: 130, h: 6 },
  { name: 'South hallway', x: 1, y: 49, w: 130, h: 6 },
  { name: 'West hallway', x: 1, y: 25, w: 6, h: 24 },
  { name: 'Center hallway', x: 63, y: 25, w: 6, h: 24 },
  { name: 'East hallway', x: 125, y: 25, w: 6, h: 24 },
  { name: 'Main lobby', x: 63, y: 1, w: 6, h: 18 },
  { name: 'South lobby', x: 63, y: 55, w: 6, h: 18 },
];

const CLASSROOM_COLUMNS = [
  [1, 15], [17, 15], [33, 14], [48, 14], [70, 15], [86, 15], [102, 14], [117, 14],
];
const CLASSROOM_STUDENTS = 28;

const classroomRow = (firstNumber, y, doorY) =>
  CLASSROOM_COLUMNS.map(([x, w], i) => ({
    name: `Room ${firstNumber + i}`,
    x, y, w, h: 17,
    students: CLASSROOM_STUDENTS,
    doors: [{ x: x + Math.floor(w / 2), y: doorY, w: 2, h: 1 }],
  }));

const sharedRoom = (name, x, w, students, doorWidth) => {
  const doorX = x + Math.floor((w - doorWidth) / 2);
  return {
    name, x, y: 26, w, h: 22, students,
    doors: [
      { x: doorX, y: 25, w: doorWidth, h: 1 },
      { x: doorX, y: 48, w: doorWidth, h: 1 },
    ],
  };
};

const ROOMS = [
  ...classroomRow(101, 1, 18),
  ...classroomRow(109, 56, 55),
  sharedRoom('Cafeteria', 8, 33, 80, 4),
  sharedRoom('Library', 42, 20, 24, 2),
  sharedRoom('Gym', 70, 33, 40, 4),
  sharedRoom('Art room', 104, 20, 28, 2),
];

const EXITS = [
  { id: 'main', name: 'Main entrance', x: 63, y: 0, w: 6, h: 1, side: 'top', stepFree: true },
  { id: 'east', name: 'East exit', x: 131, y: 35, w: 1, h: 4, side: 'right', stepFree: true },
  { id: 'south', name: 'South exit', x: 63, y: 73, w: 6, h: 1, side: 'bottom', stepFree: false },
  { id: 'west', name: 'West exit', x: 0, y: 35, w: 1, h: 4, side: 'left', stepFree: false },
];

export function cellsOf(rect, width) {
  return Array.from({ length: rect.w * rect.h }, (_, i) =>
    (rect.y + Math.floor(i / rect.w)) * width + rect.x + (i % rect.w));
}

export function createSampleSchool() {
  const cells = new Uint8Array(WIDTH * HEIGHT); // starts as solid wall
  const carve = (rect, type) => cellsOf(rect, WIDTH).forEach((c) => { cells[c] = type; });

  HALLWAYS.forEach((hall) => carve(hall, FLOOR));
  ROOMS.forEach((room) => carve(room, FLOOR));
  ROOMS.forEach((room) => room.doors.forEach((door) => carve(door, DOOR)));
  EXITS.forEach((exit) => carve(exit, EXIT));

  return {
    width: WIDTH, height: HEIGHT, cells, rooms: ROOMS, hallways: HALLWAYS, exits: EXITS,
  };
}

const contains = (rect, x, y) =>
  x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;

export function placeName(school, x, y) {
  const place = [...school.hallways, ...school.rooms].find((p) => contains(p, x, y));
  return place ? place.name : 'a doorway';
}
