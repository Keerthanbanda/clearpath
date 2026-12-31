// Finds a corner for the tour's card where it covers as little as possible of what it points at.
const EDGE = 12; // pixels
const HEADER = 80;
export const NARROW = 860; // on screens up to this wide, the card fills the width

const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

// `spots` go from the most to the least wanted. A later one has to be better to win.
export const leastCovered = (spots, target) => spots.reduce((best, spot) => (overlap(spot, target) < overlap(best, target) ? spot : best));

export function spotsFor({ width, height }, page, side = 'right') {
  const isNarrow = page.width <= NARROW;
  const sides = isNarrow ? ['left'] : side === 'left' ? ['left', 'right'] : ['right', 'left'];
  const box = (at, edge) => {
    const left = at === 'left' ? EDGE : page.width - EDGE - width;
    const top = edge === 'top' ? HEADER : page.height - EDGE - height;
    return { side: at, edge, left, top, right: left + width, bottom: top + height };
  };
  return ['bottom', 'top'].flatMap((edge) => sides.map((at) => box(at, edge)));
}

export function placeCard(card, target, side) {
  const page = { width: document.documentElement.clientWidth, height: window.innerHeight };
  const spots = spotsFor(card.getBoundingClientRect(), page, side);
  const spot = target ? leastCovered(spots, target.getBoundingClientRect()) : spots[0];
  Object.assign(card.dataset, { side: spot.side, edge: spot.edge });
}
