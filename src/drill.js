// Runs whole drills at once and sums them up, for lessons, charts and reports.
import { Simulation } from './simulation.js';

const SAMPLE_EVERY = 1; // seconds between points on a chart
export const CROWDS = [501, 502, 503, 504, 505];
const mean = (numbers) => numbers.reduce((sum, n) => sum + n, 0) / numbers.length;

// One drill, with the number of people out at each second.
export function recordDrill(setup) {
  const simulation = new Simulation(setup);
  const people = simulation.students.length;
  const wheelchairUsers = simulation.students.filter((s) => s.wheelchair);
  const points = [{ seconds: 0, safe: 0 }];
  let stepFreeSeconds = 0;
  while (!simulation.done) {
    simulation.step();
    if (simulation.seconds - points.at(-1).seconds >= SAMPLE_EVERY || simulation.done) {
      points.push({ seconds: simulation.seconds, safe: simulation.count('safe') });
    }
    if (stepFreeSeconds === 0 && wheelchairUsers.every((s) => s.status !== 'inside')) stepFreeSeconds = simulation.seconds;
  }
  return { ...simulation.result(), people, points, stepFreeSeconds };
}

// The average of several different crowds, because one crowd can be lucky.
export function measureDrill(setup, crowds = CROWDS) {
  const runs = crowds.map((seed) => recordDrill({ ...setup, seed }));
  return {
    seconds: mean(runs.map((run) => run.seconds)),
    averageSeconds: mean(runs.map((run) => run.averageSeconds)),
    stepFreeSeconds: mean(runs.map((run) => run.stepFreeSeconds)),
    stranded: Math.max(...runs.map((run) => run.stranded)),
    timedOut: runs.some((run) => run.timedOut),
    people: runs[0].people,
    points: runs[0].points,
    crowds: crowds.length,
  };
}
