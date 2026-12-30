// The questions on the class worksheet. Every answer is worked out from the model.
import { nearestExitPlan } from './planner.js';
import { USUAL_ASSUMPTIONS } from './simulation.js';
import { CELL_METERS } from './school.js';
import { walksFrom } from './walks.js';

const round = (n) => Math.round(n);

export function worksheetFor(school) {
  const { walkSpeed, doorFlow } = USUAL_ASSUMPTIONS;
  const walks = walksFrom(school);
  const farthest = walks.reduce((far, walk) => (walk.nearest > far.nearest ? walk : far));
  const plan = nearestExitPlan(school, school.exits);
  const exitName = (room) => school.exits.find((exit) => exit.id === plan[room]).name;
  const exit = school.exits[0];
  const width = Math.max(exit.w, exit.h) * CELL_METERS;
  const each = doorFlow * width;
  const students = school.rooms.reduce((sum, room) => sum + room.students, 0);
  const longer = walks.filter(({ extra }) => extra > 1);
  return [
    { question: `Find ${farthest.room} on the map. Which exit is the shortest walk?`, answer: exitName(farthest.room) },
    {
      question: `That walk is about ${round(farthest.nearest)} meters. People walk about ${walkSpeed} meters each second. How long does it take with no crowd?`,
      answer: `${round(farthest.nearest)} ÷ ${walkSpeed} is about ${round(round(farthest.nearest) / walkSpeed)} seconds.`,
    },
    {
      question: `The ${exit.name} is ${width} meters wide. About ${doorFlow} people fit through each meter every second. How many people get through in one minute?`,
      answer: `${doorFlow} × ${width} × 60 is about ${round(each * 60)} people.`,
    },
    {
      question: `There are ${students} students and ${school.exits.length} exits. If the students split up evenly, how many use each exit?`,
      answer: `${students} ÷ ${school.exits.length} is about ${round(students / school.exits.length)} students.`,
    },
    {
      question: 'Some exits have steps. How many rooms have a longer walk to a step-free exit than to their nearest exit?',
      answer: longer.length === 0 ? 'None in this model.' : `${longer.length} of ${walks.length} rooms.`,
    },
    {
      question: 'Name two things real people do in a drill that this model leaves out.',
      answer: 'Answers vary. Examples: people stop to talk, look for friends, turn back, or don’t hear the alarm.',
    },
  ];
}
