// The parts of a model that can be shown or hidden in the Model Explorer. They only
// change the picture: hiding a wall here doesn't change any drill.
export const LAYERS = [
  { id: 'roof', name: 'Roof', about: 'The flat roof and its skylights. Take it off to see the rooms.', usual: 0 },
  { id: 'exterior', name: 'Exterior', about: 'The outer skin: facade and window glass.', usual: 1 },
  { id: 'structure', name: 'Walls', about: 'Inside walls and the glass beside the hallways.', usual: 1 },
  { id: 'furniture', name: 'Furniture', about: 'Desks, shelves and plants. Added for scale, not read from a plan.', usual: 1 },
  { id: 'landscaping', name: 'Landscaping', about: 'Trees, hedges, lawns and paths.', usual: 1 },
  { id: 'floor', name: 'Floor', about: 'Rooms in wood, hallways in sage.', usual: 1 },
  { id: 'materials', name: 'Materials', about: 'Wood, stone and color. Turned off, everything is plain clay.', usual: 1 },
  { id: 'wireframe', name: 'Wireframe', about: 'Dark lines along every edge.', usual: 0 },
];
// `differences` is for a model that starts another way: the campus has its roof on.
export const usualLayers = (differences = {}) => ({ ...Object.fromEntries(LAYERS.map(({ id, usual }) => [id, usual])), ...differences });

// A viewing style, plus what the materials and wireframe layers change about it.
export const lookWithLayers = (look, { materials, wireframe }) => ({ ...look, clay: Math.max(look.clay, 1 - materials), lines: Math.max(look.lines, wireframe) });

// How far each layer moves in the exploded view, in cells.
export const APART = { ground: -8, walls: 8, facade: 3, outward: 6, roof: 15 };
