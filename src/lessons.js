// The lessons in the drill lab. Each one asks for a prediction, then tests it.
// The right answer isn't written down anywhere: it comes from the simulation.
import { buildSchool } from './blueprint.js';
import { SAMPLE_CHANGES } from './sample-plan.js';
import { createSampleSchool } from './school.js';
import { USUAL_ASSUMPTIONS } from './simulation.js';
import { templateById } from './templates.js';

const EXTRA_REACTION = 30; // seconds

// The learning center, with every exit made wider or narrower.
function learningCenter(widthTimes = 1) {
  const { blueprint } = templateById('learning-center').create();
  const exits = blueprint.exits.map((exit) => ({ ...exit, meters: exit.meters * widthTimes }));
  return buildSchool({ ...blueprint, exits }).school;
}

const withStepFree = (school, ids) => ({
  ...school, exits: school.exits.map((exit) => ({ ...exit, stepFree: ids.includes(exit.id) })),
});

export const LESSONS = [
  {
    id: 'doors',
    title: 'Wider doors',
    idea: 'A line forms when people reach a door faster than they fit through it.',
    question: 'Every exit in this learning center becomes twice as wide. What happens to the time?',
    measure: 'seconds',
    setups: () => [
      { name: 'Normal exits', options: { school: learningCenter() } },
      { name: 'Exits twice as wide', options: { school: learningCenter(2) } },
    ],
    choices: [
      { text: 'It’s cut in half', fits: (before, after) => after <= before * 0.6 },
      { text: 'It drops, but not by half', fits: (before, after) => after > before * 0.6 && after < before - 1 },
      { text: 'Nothing changes', fits: (before, after) => after >= before - 1 },
    ],
    why: 'The line at the door gets shorter, but people still have to notice the alarm and walk there. A door can only fix the waiting part.',
    talk: 'Where in your day do you wait at a door because everyone arrives at once?',
  },
  {
    id: 'nearest',
    title: 'Nearest or quickest',
    idea: 'The nearest exit is a good guess, unless everyone makes the same guess.',
    question: 'Two rooms are told to use the main entrance instead of their nearest exit. They walk farther. What happens to the whole school?',
    measure: 'seconds',
    setups: () => {
      const school = createSampleSchool();
      return [
        { name: 'Everyone uses the nearest exit', options: { school, wheelchairCount: 4 } },
        { name: 'Two rooms use the main entrance', options: { school, wheelchairCount: 4, plan: SAMPLE_CHANGES } },
      ];
    },
    choices: [
      { text: 'It empties sooner', fits: (before, after) => after < before - 2 },
      { text: 'No real difference', fits: (before, after) => Math.abs(after - before) <= 2 },
      { text: 'It takes longer', fits: (before, after) => after > before + 2 },
    ],
    why: 'The busiest door decides when the last person gets out. Moving two rooms to a quieter door shortens the longest line.',
    talk: 'How could a school teach a longer route without confusing people?',
  },
  {
    id: 'reaction',
    title: 'Getting started',
    idea: 'A drill starts when people start moving, not when the alarm sounds.',
    question: `The slowest rooms take ${EXTRA_REACTION} seconds longer to get going. How much later is the school empty?`,
    measure: 'seconds',
    setups: () => {
      const school = createSampleSchool();
      const reactionSpread = USUAL_ASSUMPTIONS.reactionSpread + EXTRA_REACTION;
      return [
        { name: 'Rooms start within 14 seconds', options: { school } },
        { name: 'Rooms start within 44 seconds', options: { school, assumptions: { reactionSpread } } },
      ];
    },
    choices: [
      { text: `Less than ${EXTRA_REACTION} seconds`, fits: (before, after) => after - before < EXTRA_REACTION - 3 },
      { text: `About ${EXTRA_REACTION} seconds`, fits: (before, after) => Math.abs(after - before - EXTRA_REACTION) <= 3 },
      { text: `More than ${EXTRA_REACTION} seconds`, fits: (before, after) => after - before > EXTRA_REACTION + 3 },
    ],
    why: 'When rooms start at different times, fewer people reach the doors together. Some of the lost time comes back as shorter lines.',
    talk: 'What makes people slow to start in a drill?',
  },
  {
    id: 'steps',
    title: 'Exits without steps',
    idea: 'An exit only counts if you can use it.',
    question: 'This school goes from four step-free exits to one. When are the wheelchair users out?',
    measure: 'stepFreeSeconds',
    setups: () => {
      const school = createSampleSchool();
      return [
        { name: 'Every exit is step-free', options: { school: withStepFree(school, school.exits.map((exit) => exit.id)), wheelchairCount: 8 } },
        { name: 'Only the east exit is', options: { school: withStepFree(school, ['east']), wheelchairCount: 8 } },
      ];
    },
    choices: [
      { text: 'About the same time', fits: (before, after) => after <= before + 5 },
      { text: 'Later than before', fits: (before, after) => after > before + 5 },
      { text: 'Sooner than before', fits: () => false },
    ],
    why: 'On average their walk doubles, and many pass closer exits they can’t use. Where that one exit is matters too: with only the main entrance step-free, they get out a little sooner than before, because the line there is short.',
    talk: 'Which doors at a building you know would work for someone who can’t use steps?',
  },
];
