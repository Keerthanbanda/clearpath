// Works out what each room's poster should say.
import { nearestExitPlan } from './planner.js';

export function directionsFor(school, plan) {
  const usual = plan ?? nearestExitPlan(school, school.exits);
  const stepFreeExits = school.exits.filter((exit) => exit.stepFree);
  const stepFree = stepFreeExits.length > 0 ? nearestExitPlan(school, stepFreeExits) : {};
  const byId = (id) => school.exits.find((exit) => exit.id === id) ?? null;

  return school.rooms.filter((room) => room.students > 0).map((room) => {
    const exit = byId(usual[room.name]);
    const others = school.exits.filter((other) => other.id !== exit.id);
    const backup = others.length > 0 ? byId(nearestExitPlan(school, others)[room.name]) : null;
    return { room, exit, backup, stepFreeExit: exit.stepFree ? exit : byId(stepFree[room.name]) };
  });
}
