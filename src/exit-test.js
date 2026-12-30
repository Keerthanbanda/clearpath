// The report's test: run the drill with each exit closed, one at a time.
// Results stay in the building's own order. This is for learning how routes
// share a crowd, so exits are never ranked.
import { Simulation } from './simulation.js';

export const CROWDS = [301, 302, 303, 304, 305, 306];
const mean = (numbers) => numbers.reduce((sum, n) => sum + n, 0) / numbers.length;

export function testEveryExit({ school, wheelchairCount = 0, onProgress = () => {} }) {
  let done = 0;
  const total = (school.exits.length + 1) * CROWDS.length;
  const measure = (closedExits) => {
    const runs = CROWDS.map((seed) => {
      const run = new Simulation({ school, closedExits, wheelchairCount, seed }).runToEnd().result();
      done += 1;
      onProgress(done, total);
      return run;
    });
    return {
      seconds: mean(runs.map((run) => run.seconds)),
      stranded: Math.max(...runs.map((run) => run.stranded)),
      timedOut: runs.some((run) => run.timedOut),
      jam: runs[0].jam,
    };
  };

  const open = measure([]);
  const blocked = school.exits.map((exit) => {
    const result = measure([exit.id]);
    return { ...result, exit: exit.name, stepFree: exit.stepFree, slower: result.seconds - open.seconds };
  });
  return { crowds: CROWDS.length, open, blocked };
}

const seconds = (n) => `${Math.round(Math.abs(n))} ${Math.round(Math.abs(n)) === 1 ? 'second' : 'seconds'}`;

// What a class can take from the results. Every line follows from the numbers.
export function lessonsFrom({ open, blocked }) {
  const slower = blocked.map((b) => b.slower);
  const [least, most] = [Math.min(...slower), Math.max(...slower)];
  const lessons = [];
  if (most >= 1) lessons.push(`Closing one exit changed the time by up to ${seconds(most)}. The crowd has to share the doors that are left.`);
  else lessons.push('Closing any one exit hardly changed the time. The other doors had room to spare.');
  if (least <= -3) lessons.push(`Closing one exit made the drill ${seconds(least)} quicker. The nearest door isn’t always the quickest when everyone picks it.`);
  if (blocked.some((b) => b.stranded > open.stranded)) {
    lessons.push('With some exits closed, a few people had no way out in this model. A second step-free exit would give everyone a backup.');
  }
  const stepFree = blocked.filter((b) => b.stepFree).length;
  if (stepFree === 0) lessons.push('No exit here is step-free, so wheelchair users can’t leave by themselves. What would you change?');
  if (stepFree === 1) lessons.push('Only one exit here is step-free. What happens to someone who needs it if it’s closed?');
  return lessons;
}
