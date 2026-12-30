// The eight steps from a drawing to a building. The first three happen in order.
// The rest can be visited in any order, because fixing a map goes back and forth.
export const STUDIO_STEPS = [
  { id: 'add', name: 'Pick a drawing' },
  { id: 'look', name: 'Look at it', title: 'Is this the right drawing?', help: 'Straight, dark lines on white work best. You can still use another picture.' },
  { id: 'read', name: 'Let it read', title: 'Reading your plan', help: 'It runs on this computer. You’ll see each part as it’s found.' },
  { id: 'check', name: 'Check the guesses', title: 'What it wasn’t sure about', help: 'These are guesses, not facts. Pick one, fix it or say it looks right.' },
  { id: 'fix', name: 'Fix the map', title: 'Fix the map', help: 'Pick anything on the drawing to change it. Use the tools above to add what’s missing.' },
  { id: 'people', name: 'Set the people', title: 'Who’s in each room?', help: 'These numbers were filled in from the size of each room. Change any that don’t make sense.' },
  { id: 'test', name: 'Test the map', title: 'Can everyone get out?', help: 'ClearPath looks for rooms with no door, rooms that overlap and exits nobody can reach.' },
  { id: 'build', name: 'Build it', title: 'Ready to stand up', help: 'This is your map in 3D. The wall height and furniture are filled in for you.' },
];
const FIRST_OPEN = STUDIO_STEPS.findIndex(({ id }) => id === 'check');

export const placeOf = (id) => STUDIO_STEPS.findIndex((step) => step.id === id);
export const canVisit = (id, now) => placeOf(id) >= FIRST_OPEN && placeOf(now) >= FIRST_OPEN;

// A map drawn by hand has nothing to check, so that step is left out.
export function neighbor(id, by, hasGuesses) {
  const list = STUDIO_STEPS.slice(FIRST_OPEN).filter((step) => step.id !== 'check' || hasGuesses);
  return list[list.findIndex((step) => step.id === id) + by] ?? null;
}

// Everything on the map a person should still look at.
export const guessesIn = ({ spaces, doors, exits }) => [...spaces, ...doors, ...exits].filter(({ check }) => check);
