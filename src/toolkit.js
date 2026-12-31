// The teacher toolkit: what each page is for, how long it takes and what it teaches.
// Answers about a building are worked out from its model, so they always match the picture.
import { recordDrill } from './drill.js';
import { USUAL_ASSUMPTIONS } from './simulation.js';
import { walksFrom } from './walks.js';

export const SAME_WALK = 1; // meters; less than this and two walks count as equal
const SEED = 501;
const WHEELCHAIRS = 2;
const FIRST_START = 4; // seconds, always part of the slowest start

// `minutes` are our own estimates. The page says so.
export const KIT = [
  { group: 'Lessons', pages: [
    { id: 'read-building', name: 'Read a building', title: 'Read a building before you see it', minutes: 20, building: 'library',
      goal: 'Say what a building is like from its plan alone.', needs: 'This page and a pencil',
      intro: 'This is the plan of a made-up library. Work through it one step at a time.' }] },
  { group: 'Activities', pages: [
    { id: 'drawing-model', name: 'Drawing or model?', title: 'Drawing or model?', minutes: 15, building: 'learning-center',
      goal: 'Tell what a drawing shows better, what a model shows better, and what neither can tell you.', needs: 'This page and a pencil',
      intro: 'Both pictures show the same made-up learning center. Which one would you reach for?' },
    { id: 'assumptions', name: 'What the model assumes', title: 'What the model assumes', minutes: 15, building: 'library',
      goal: 'Find the guesses inside a model and see which one matters most.', needs: 'This page and a pencil. A screen is optional.',
      intro: 'A simulation treats some things as true so that it can give an answer. These are ClearPath’s.' },
    { id: 'design', name: 'Design for everyone', title: 'Design for everyone', minutes: 25, building: 'classroom-building',
      goal: 'Find who a building leaves out, and change it so that it doesn’t.', needs: 'This page, a pencil and a partner',
      intro: 'One exit of this made-up building has steps. Look at what that changes, then fix it on the plan.' },
    { id: 'reading', name: 'Read a result', title: 'Read a result', minutes: 10,
      goal: 'Read a line chart of people leaving, and say what it can’t show.', needs: 'This page and a pencil',
      intro: 'The line shows how many people are out at each moment of a practice drill.' }] },
  { group: 'Short pages', pages: [
    { id: 'symbols', name: 'Plan symbols', title: 'What does this symbol mean?', minutes: 10,
      goal: 'Name the marks architects use on a floor plan.', needs: 'This page and a pencil', intro: 'Name each symbol, then say what it tells you.' },
    { id: 'words', name: 'Words to know', title: 'Words to know', minutes: 10,
      goal: 'Use the words that come up in drills and in design.', needs: 'This page and a pencil', intro: 'You’ll hear these in the lessons and in real drills.' },
    { id: 'reflect', name: 'Looking back', title: 'Looking back', minutes: 5,
      goal: 'Say what you learned, and what you’d still like to know.', needs: 'This page and a pencil', intro: 'There are no wrong answers here. Write a sentence or two for each.' }] },
];
export const KIT_PAGES = KIT.flatMap(({ pages }) => pages);

const meters = (n) => `${Math.round(n)} meters`;
const nearestName = (school, room) => {
  const { exits } = school;
  return exits.reduce((best, exit) => {
    const { nearest } = walksFrom(school, [exit]).find((walk) => walk.room === room);
    return !best || nearest < best.nearest ? { name: exit.name, nearest } : best;
  }, null);
};

// The farthest room makes the most interesting walk to trace.
export function planSteps(school) {
  const { room } = walksFrom(school).reduce((far, walk) => (walk.nearest > far.nearest ? walk : far));
  const exit = nearestName(school, room);
  return [
    { minutes: 3, title: 'Look', ask: 'Cover the room names. What kind of building could this be? What makes you think so?', notes: 'Room sizes are the best clue: one large open room, with smaller ones around it.' },
    { minutes: 5, title: 'Find', ask: 'Trace one wall, one doorway and one exit. Then shade the space people walk through to get anywhere.', notes: `There are ${school.rooms.length} rooms and ${school.exits.length} exits. The shaded space between them is the hallway.` },
    { minutes: 5, title: 'Walk', ask: `Put your finger in ${room}. Trace the shortest way outside. How many doorways do you go through?`, notes: `The shortest walk ends at the ${exit.name}. It’s about ${meters(exit.nearest)} in the model.` },
    { minutes: 4, title: 'Doubt', ask: 'Write down three things this plan can’t tell you.', notes: 'How high the ceiling is, whether a door is heavy, what the signs say, how loud it is, what’s on another floor.' },
    { minutes: 3, title: 'Share', ask: 'Read one of your three to the class. How could you find it out?', notes: 'Visit, ask someone who works there, measure, or look at another kind of drawing.' },
  ];
}

export const WHICH_PICTURE = [
  { ask: 'How many rooms are there?', best: 'Drawing', why: 'On a plan, nothing hides behind anything else.' },
  { ask: 'Which room is the widest?', best: 'Drawing', why: 'A plan has one scale all over. In 3D, far things look smaller.' },
  { ask: 'Could a tall shelf block someone’s view?', best: 'Model', why: 'A flat plan doesn’t show height.' },
  { ask: 'What would you see as you walk in?', best: 'Model', why: 'A model lets you look from where a person stands.' },
  { ask: 'How high is the ceiling really?', best: 'Neither', why: 'The plan doesn’t say. ClearPath gives every wall one height, and that height is a guess.' },
  { ask: 'Is the front door hard to open?', best: 'Neither', why: 'Somebody has to go and try it.' },
];

const { walkSpeed, reactionSpread, doorFlow } = USUAL_ASSUMPTIONS;
export const MODEL_SAYS = [
  'Everyone hears the alarm and leaves.',
  `Everyone on foot walks ${walkSpeed} meters every second.`,
  `The last room starts moving ${reactionSpread + FIRST_START} seconds after the alarm.`,
  `Each meter of door lets ${doorFlow} people through every second.`,
  'Nobody stops, turns back or looks for a friend.',
];

const CHANGES = [
  { name: 'The usual assumptions', assumptions: {} },
  { name: 'People walk slower: 0.8 meters a second', assumptions: { walkSpeed: 0.8 } },
  { name: 'Rooms start later: the last one after 44 seconds', assumptions: { reactionSpread: 40 } },
  { name: 'Doors let fewer people through: 0.8 a second', assumptions: { doorFlow: 0.8 } },
];
export function assumptionResults(school) {
  return CHANGES.map(({ name, assumptions }) => ({ name, seconds: recordDrill({ school, closedExits: [], wheelchairCount: WHEELCHAIRS, seed: SEED, assumptions }).seconds }));
}

export const walkTable = (school) => walksFrom(school).map(({ room, nearest, stepFree, extra }) => ({
  room, nearest: meters(nearest), stepFree: Number.isFinite(stepFree) ? meters(stepFree) : 'No way out', isLonger: extra > SAME_WALK,
}));

export const REFLECTIONS = [
  { ask: 'What surprised you today?', notes: 'Start here. It shows what the class expected before the lesson.' },
  { ask: 'What does the simulation leave out that matters to you?', notes: 'Friends, noise, smoke, being tired, not knowing the building.' },
  { ask: 'Whose way through a building did you think about for the first time?', notes: 'Let people pass. Nobody has to talk about their own needs.' },
  { ask: 'If you designed a school, what’s one thing you would do?', notes: 'Ask for the reason as well as the idea.' },
  { ask: 'What do you still want to know, and who could answer it?', notes: 'Questions about your own school’s plan go to the staff who are responsible for it.' },
];
