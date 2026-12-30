// The safety report's test: block every exit in turn and see what it costs.
import { Simulation } from './simulation.js';

const CROWDS = [301, 302, 303, 304, 305, 306];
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
  // Leaving people behind is always worse than being slow.
  return {
    crowds: CROWDS.length,
    open,
    blocked: blocked.sort((a, b) => b.stranded - a.stranded || b.slower - a.slower),
  };
}

// Plain advice that follows directly from the results.
export function adviceFrom({ open, blocked }) {
  const worst = blocked[0];
  const stepFree = blocked.filter((b) => b.stepFree);
  const advice = [];
  if (worst.stranded > open.stranded) {
    const count = worst.stranded - open.stranded;
    advice.push(`Plan for the ${worst.exit} being blocked. ${count} ${count === 1 ? 'person has' : 'people have'} no way out without it.`);
  } else if (worst.slower >= 1) {
    advice.push(`Keep the ${worst.exit} clear at all times. Losing it slows everyone down the most.`);
  }
  if (stepFree.length === 0) advice.push('Add a step-free exit. Wheelchair users have no way out by themselves right now.');
  if (stepFree.length === 1) advice.push(`Add a second step-free exit. The ${stepFree[0].exit} is the only one, so wheelchair users depend on it.`);
  if (worst.slower >= 1) advice.push(`Hold one drill with the ${worst.exit} closed, so people know their second choice.`);
  return advice;
}
