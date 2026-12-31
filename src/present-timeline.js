// The presentation's clock: seven parts, 90 seconds. Plain math, so it can be tested.
export const PARTS = [
  { name: 'The problem', seconds: 12 },
  { name: 'See a building', seconds: 14 },
  { name: 'Drawing to model', seconds: 14 },
  { name: 'Learning by trying', seconds: 15 },
  { name: 'Inclusive design', seconds: 13 },
  { name: 'How it’s built', seconds: 12 },
  { name: 'What’s next', seconds: 10 },
];
export const LENGTH = PARTS.reduce((sum, { seconds }) => sum + seconds, 0);
export const startOf = (index) => PARTS.slice(0, index).reduce((sum, { seconds }) => sum + seconds, 0);

// Which part is showing at a moment, and how many seconds into it we are.
export function partAt(seconds) {
  const time = Math.min(Math.max(seconds, 0), LENGTH);
  const index = PARTS.findLastIndex((_, i) => time >= startOf(i));
  return { index, into: time - startOf(index), share: (time - startOf(index)) / PARTS[index].seconds };
}

// Back goes to the start of this part first, like a music player.
export function stepFrom(seconds, by) {
  const { index, into } = partAt(seconds);
  const target = by < 0 && into > 2 ? index : index + by;
  return startOf(Math.min(Math.max(target, 0), PARTS.length - 1));
}
