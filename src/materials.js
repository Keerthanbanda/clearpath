// The colors and materials every building shares with the miniature campus: ivory
// walls, warm wood, sage furniture, clear glass, stone paths and planting.
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export const COLORS = {
  wall: '#fbf4e9', room: '#f3e5cd', hallway: '#d3dcc6', ground: '#e4d8c6', facade: '#e6d9c3', panel: '#6f9480',
  wood: '#d2a36a', darkWood: '#9a6a42', sage: '#8fa78a', deepSage: '#5f7f69', board: '#fffaf0', cream: '#efe4d2', gold: '#c39a51',
  forest: '#1f4633', glass: '#a9c7b4', grass: '#93a765', path: '#d9cbb5', leaf: '#6d8a3f', lightLeaf: '#93a552', roof: '#d3cab8', trunk: '#7a5a3c',
  walk: '#1c4a39', chair: '#b27d1e', clay: '#d6c0a4', paper: '#fff9f0',
};
export const PAINT = Object.fromEntries(Object.entries(COLORS).map(([name, hex]) => [name, rgb(hex)]));

// The graphics card draws a texture for each of these. Anything else is smooth plaster.
export const KINDS = { plaster: 0, wood: 1, glass: 2, grass: 3, stone: 4, leaf: 5 };
const KIND_OF = {
  wood: KINDS.wood, darkWood: KINDS.wood, trunk: KINDS.wood, panel: KINDS.glass, glass: KINDS.glass, grass: KINDS.grass,
  ground: KINDS.stone, path: KINDS.stone, roof: KINDS.stone, leaf: KINDS.leaf, lightLeaf: KINDS.leaf,
};

// An item has room for three color numbers, so its material travels inside the first
// one: every 2 added to red is one step along the list above. Red itself is never above 1.
const STEP = 2;
export const withKind = ([r, g, b], name) => [r + STEP * (KIND_OF[name] ?? KINDS.plaster), g, b];
export function splitKind([r, g, b]) {
  const kind = Math.floor(r / STEP + 0.01);
  return { kind, color: [r - kind * STEP, g, b] };
}
