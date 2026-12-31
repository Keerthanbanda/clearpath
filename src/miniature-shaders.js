// The graphics card programs for the school miniature.
const HEAD = `#version 300 es
precision highp float; precision highp int;`;

// Where things are during the assembly and in the exploded view.
const MOVE = `
uniform float build; uniform float explode; uniform float time;
float during(float from, float to) { return smoothstep(from, to, build); }
float lift(int layer) { return explode * (layer == 3 ? 5.0 : layer == 2 ? 2.5 : 0.0); }`;

// The materials are numbered as in tools/miniature/mesh.mjs. The ground comes first,
// then everything structural rises, then furniture, glass and plants settle in.
const KINDS = `
bool isGround(int m, float height) { return m == 12 || m == 17 || m == 19 || (m == 3 && height < 0.051); }
bool isStructure(int m, int layer) { return m < 2 || m == 5 || m == 6 || m == 11 || m == 16 || m == 18 || (layer == 3 && m != 4); }
// How much of each layer is showing: roof, exterior, inside walls, furniture, landscaping, floor.
uniform float shown[6];
// The parts are numbered as in tools/miniature/mesh.mjs: 1 furniture, 2 garden, 3 inside walls, 4 people.
float share(int m, int layer, int part, float height) {
  if (part == 4) return 1.0;
  if (part == 2 || m == 17 || m == 5 || m == 11) return shown[4];
  if (part == 1) return shown[3];
  if (layer == 3) return shown[0];
  if (isGround(m, height)) return 1.0;
  if (part == 3) return shown[2];
  return m == 1 ? shown[5] : shown[1];
}
float crumb(vec3 at) { vec3 p = fract(floor(at * 9.0) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
// A layer goes away in small crumbs, so it's never half see-through.
bool hidden(int m, int layer, int part, float height, vec3 at) { return crumb(at) >= share(m, layer, part, height); }`;

const POINT = `${HEAD}
layout(location=0) in vec3 place; layout(location=1) in uvec2 kind;
layout(location=2) in vec3 normal; layout(location=3) in vec4 baked;
${MOVE} ${KINDS}
flat out int material; flat out int layer; flat out int part; out vec3 facing; out vec4 light; out vec3 world; out float height;
vec3 settle() {
  material = int(kind.x); layer = int(kind.y) & 7; part = int(kind.y) >> 3; facing = normalize(normal); light = baked;
  vec3 at = place * (32767.0 / 1500.0);
  height = at.y;
  bool ground = isGround(material, height);
  bool structure = ground || isStructure(material, layer);
  if (ground) at.y -= 1.2 * (1.0 - during(0.0, 0.1));
  if (!structure) at.y += 1.6 * (1.0 - during(0.5 + 0.012 * (at.x + 11.0), 0.62 + 0.012 * (at.x + 11.0)));
  at.y += lift(layer);
  world = at;
  return at;
}`;

export const SOLID_VERTEX = `${POINT}
uniform mat4 camera;
void main() { gl_Position = camera * vec4(settle(), 1.0); }`;

export const SHADOW_VERTEX = `${POINT}
uniform mat4 sun;
void main() { gl_Position = sun * vec4(settle(), 1.0); }`;

const HIDE = `${KINDS}
uniform float build; uniform float cut;
// The cutaway view lowers a blade through everything except the trees.
bool sliced(int material, float height) { return cut > 0.0 && material != 11 && height > mix(13.0, 2.2, cut); }
// The walls rise out of the drawing: anything above this height isn't there yet.
float rising() { return mix(-0.2, 7.6, smoothstep(0.24, 0.62, build)); }
bool missing(int material, int layer, float height, float x) {
  if (sliced(material, height)) return true;
  if (isGround(material, height)) return build <= 0.0;
  if (isStructure(material, layer)) return height > rising();
  return build < 0.5 + 0.012 * (x + 11.0);
}`;

export const SHADOW_FRAGMENT = `${HEAD}
flat in int material; flat in int layer; flat in int part; in float height; in vec3 world; ${HIDE}
void main() { if (material == 4 || material == 7 || missing(material, layer, height, world.x) || hidden(material, layer, part, height, world)) discard; }`;

const NOISE = `
float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;

const LIGHT = `
uniform highp sampler2DShadow shadows; uniform sampler2D foliage;
uniform mat4 sun; uniform vec3 toSun; uniform vec3 sunColor; uniform vec3 skyTint; uniform float lampPower;
uniform vec3 spotlight; uniform float spotPower; uniform float time; uniform float dapple;
const vec2 SPOTS[12] = vec2[](vec2(-0.33,-0.41), vec2(-0.84,-0.07), vec2(-0.70,0.46), vec2(-0.20,0.62), vec2(0.96,-0.19), vec2(0.47,-0.48),
  vec2(0.52,0.77), vec2(0.19,-0.89), vec2(0.51,0.06), vec2(0.90,0.41), vec2(-0.32,-0.93), vec2(-0.79,-0.60));
float leafShade(vec2 at) {
  float sway = sin(time * 0.35) * 0.006;
  float a = texture(foliage, at * 0.055 + vec2(sway, sway * 0.6)).r;
  float b = texture(foliage, at * 0.034 + vec2(0.37 - sway, 0.21)).r;
  // Big soft gaps between the branches leave warm patches of sun.
  float gaps = smoothstep(0.12, 0.75, a * 0.7 + b * 0.75);
  return 1.0 - dapple * gaps;
}
float sunlight(vec3 at, vec3 n) {
  vec4 seen = sun * vec4(at + n * 0.045, 1.0);
  vec3 spot = seen.xyz * 0.5 + 0.5;
  if (any(lessThan(spot, vec3(0.0))) || any(greaterThan(spot, vec3(1.0)))) return 1.0;
  float turn = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) * 6.283;
  mat2 spin = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
  float sum = 0.0;
  for (int i = 0; i < 12; i++) sum += texture(shadows, vec3(spot.xy + spin * SPOTS[i] * 0.0021, spot.z - 0.0006));
  return sum / 12.0;
}
vec3 film(vec3 x) {
  x *= 0.86; x = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  x = pow(clamp(x, 0.0, 1.0), vec3(1.0 / 2.2));
  return clamp(mix(vec3(dot(x, vec3(0.3, 0.6, 0.1))), x, 1.14), 0.0, 1.0); // slightly richer color
}
vec3 nearLight(vec3 at, vec3 n) {
  vec3 d = spotlight - at; float far = length(d);
  return vec3(1.0, 0.86, 0.62) * spotPower * (0.35 + 0.65 * max(dot(n, d / far), 0.0)) * smoothstep(5.2, 0.0, far);
}`;

export const SOLID_FRAGMENT = `${HEAD}
flat in int material; flat in int layer; flat in int part; in vec3 facing; in vec4 light; in vec3 world; in float height;
uniform vec3 eye; uniform float clay; uniform float paper; uniform float clear; uniform vec3 colors[20]; uniform vec3 paperColor;
uniform vec3 inside; uniform float tint; uniform float boards; uniform float panels;
out vec4 result;
${HIDE} ${NOISE} ${LIGHT}
// The rooms of each wing, measured to the middle of their outer walls: left, back, right, front.
// The numbers match WINGS, HALL and the gym in tools/miniature/campus.mjs.
const vec4 ROOMS[6] = vec4[](vec4(-11.4,-5.9,-5.5,-2.0), vec4(-4.9,-6.8,4.3,-3.6), vec4(-6.3,-1.3,-3.4,2.0), vec4(4.85,-1.6,10.9,1.7), vec4(-3.4,-2.5,3.3,2.4), vec4(5.0,-6.9,11.3,-2.0));
bool inRoom(vec2 at) {
  for (int i = 0; i < 6; i++) if (all(greaterThan(at, ROOMS[i].xy + 0.03)) && all(lessThan(at, ROOMS[i].zw - 0.03))) return true;
  return false;
}
void main() {
  if (missing(material, layer, height, world.x) || hidden(material, layer, part, height, world)) discard;
  vec3 n = normalize(facing);
  vec3 toEye = normalize(eye - world);
  if (dot(n, toEye) < 0.0 && material == 4) n = -n;
  float edge = pow(1.0 - max(dot(n, toEye), 0.0), 4.0);
  // In the Material Studio, walls inside the building can have their own color.
  bool indoors = (material == 0 || material == 18) && (part == 3 || inRoom(world.xz)) && abs(facing.y) < 0.5;
  vec3 paint = pow(mix(colors[material], inside, indoors ? tint : 0.0), vec3(2.2));
  float gloss = 0.0;
  bool stone = material == 0 || material == 12 || material == 19;
  if (stone) {
    // Pale stone: broad clouds, fine grain, and a few tiny holes.
    float cloud = noise(world * 1.3) * 0.6 + noise(world * 4.1) * 0.4;
    float grain = noise(world * 58.0);
    float hole = smoothstep(0.86, 0.93, noise(world * 17.0)) * 0.10;
    float other = material == 0 ? max(boards, panels) : 0.0; // this wall isn't stone right now
    paint *= 0.93 + 0.10 * cloud + 0.045 * (grain - 0.5) - hole * (1.0 - other);
    // Joints between the blocks of a wall, and between the paving slabs.
    bool side = abs(n.x) > abs(n.z);
    vec2 on = material == 19 ? world.xz * vec2(1.15, 1.15) : vec2((side ? world.z : world.x) * 1.45, height * 2.9);
    if (material == 0) on.x += mod(floor(on.y), 2.0) * 0.5;
    vec2 gap = abs(fract(on) - 0.5) * 2.0;
    float joint = max(smoothstep(0.955, 0.99, gap.x), smoothstep(0.93, 0.985, gap.y));
    if (material == 19 || (material == 0 && abs(n.y) < 0.5)) paint *= mix(1.0, (1.0 - 0.17 * joint) * (0.96 + 0.08 * hash(vec3(floor(on), 1.0))), 1.0 - other);
    if (other > 0.0 && abs(n.y) < 0.5) {
      float along = side ? world.z : world.x;
      // Boards stand on end, and each has its own grain and shade.
      float board = floor(along * 3.2);
      float seam = smoothstep(0.90, 0.98, abs(fract(along * 3.2) - 0.5) * 2.0);
      float streak = noise(vec3(along * 30.0, height * 1.1 + board * 7.0, board));
      paint *= mix(1.0, (1.0 - 0.5 * seam) * (0.72 + 0.42 * streak) * (0.88 + 0.24 * hash(vec3(board, 3.0, 1.0))), boards);
      // Big smooth panels, with the round marks left near their corners.
      vec2 tile = vec2(along * 0.52, height * 0.62);
      vec2 edges = abs(fract(tile) - 0.5) * 2.0;
      float cut = max(smoothstep(0.972, 0.992, edges.x), smoothstep(0.968, 0.99, edges.y));
      float mark = smoothstep(0.075, 0.055, length((edges - vec2(0.72, 0.66)) / vec2(0.52, 0.62) * 0.5));
      paint *= mix(1.0, (1.0 - 0.26 * cut - 0.22 * mark) * (0.93 + 0.14 * noise(world * 0.9)), panels);
    }
  } else if (material == 18 || (material == 2 && layer == 3)) {
    float slat = abs(fract((abs(n.x) > 0.7 ? world.z : world.x) * (material == 18 ? 6.0 : 3.6)) - 0.5) * 2.0;
    paint *= mix(0.5, 1.08, smoothstep(0.04, 0.16, slat)) * (0.86 + 0.28 * noise(vec3(world.x * 9.0, world.y * 9.0, world.z * 1.4)));
  } else if (material == 1 || material == 2) {
    float plank = abs(fract(world.z * 3.4) - 0.5) * 2.0;
    float grain = noise(vec3(world.x * 2.2, world.y * 22.0, world.z * 26.0));
    paint *= (0.85 + 0.3 * grain) * (material == 1 ? mix(0.8, 1.0, smoothstep(0.03, 0.09, plank)) : 1.0);
    gloss = 0.12;
  } else if (material == 3 && height < 0.051) paint *= 2.1; // the painted side of the base
  else if (material == 5) paint *= 0.6 + 0.8 * noise(world * 24.0);
  else if (material == 17) paint *= 0.62 + 0.75 * noise(world * 30.0) * (0.6 + 0.5 * noise(world * 2.0));
  else if (material == 16) paint *= mix(0.72, 1.0, smoothstep(0.03, 0.1, abs(fract(world.x * 2.4) - 0.5) * 2.0));
  else if (material == 6) paint *= 0.65 + 0.6 * noise(world * 6.0) * noise(world * 21.0) + 0.12;
  paint = mix(paint, vec3(0.80, 0.73, 0.65), clay * (material == 4 ? 0.0 : 1.0));

  float direct = max(dot(n, toSun), 0.0);
  float shade = direct > 0.0 ? sunlight(world, n) * leafShade(world.xz + world.y * vec2(0.6, -0.5)) : 0.0;
  float on = smoothstep(0.62, 0.95, build);
  vec3 sky = light.rgb * 1.6 * skyTint * mix(0.75, 1.0, on);
  // Sunlight that lands on the warm floor comes back up onto ceilings and walls.
  vec3 bounce = vec3(0.34, 0.21, 0.11) * (0.55 - 0.45 * n.y) * light.g * smoothstep(9.0, 0.0, world.y) * clamp(sunColor.r * 0.5, 0.0, 1.0);
  vec3 lamp = vec3(1.0, 0.68, 0.36) * (light.a * 2.3 + light.a * light.a * 1.6) * lampPower * on;
  vec3 shine = sunColor * pow(max(dot(n, normalize(toSun + toEye)), 0.0), 40.0) * gloss * shade;
  vec3 lit = paint * (sky + bounce + sunColor * direct * shade + lamp + nearLight(world, n)) + shine;
  // A soft sheen where polished concrete meets the light at a low angle.
  if (stone) lit += (sunColor * 0.10 * shade + vec3(0.05, 0.045, 0.035)) * pow(1.0 - max(dot(n, toEye), 0.0), 3.0) * (1.0 - clay);
  float solid = 1.0;
  if (material == 7) lit = vec3(1.0, 0.80, 0.52) * mix(0.75, 2.4, min(lampPower, 1.0) * on);
  if (material == 4) {
    // Sage glass: mostly clear, with the ivory room reflected toward its edges.
    float streak = smoothstep(0.45, 0.75, noise(vec3(world.x * 0.9 + world.y * 0.45, world.z * 0.9, 3.0)));
    vec3 seen = reflect(-toEye, n);
    // The garden shows green low in the glass, and the bright room shows high in it.
    vec3 garden = mix(vec3(0.07, 0.17, 0.08), vec3(0.20, 0.33, 0.13), noise(seen * 5.0 + world * 0.7));
    vec3 room = mix(garden, vec3(1.1, 1.03, 0.90), smoothstep(-0.05, 0.42, seen.y + 0.12 * streak)) * clamp(skyTint.r * 1.8, 0.0, 1.0);
    float back = clamp(0.12 + 0.75 * edge + 0.16 * streak, 0.0, 0.9);
    float glint = pow(max(dot(seen, toSun), 0.0), 90.0);
    lit = mix(vec3(0.075, 0.26, 0.155) * clamp(0.35 + skyTint.r * 1.2, 0.0, 1.0), room, back * 0.75) * (0.8 + 0.4 * shade * direct) + sunColor * glint * 0.9 + nearLight(world, n) * 0.25;
    solid = (0.17 + 0.60 * edge + 0.13 * streak + glint * 0.5) * (1.0 - 0.75 * paper) * mix(1.0, 0.5, clay);
  }
  vec3 color = film(lit);
  // The cut edge glows softly while the walls are rising.
  if (isStructure(material, layer) && build < 0.62) color = mix(color, vec3(0.76, 0.59, 0.27), smoothstep(0.16, 0.0, rising() - height) * 0.85);
  // Once the walls stand, soft light and shade turn the flat drawing into simple solid shapes.
  float solidity = smoothstep(0.30, 0.52, build) * (1.0 - paper);
  vec3 plain = paperColor * mix(0.985 + 0.015 * n.y, 0.71 + 0.10 * n.y + 0.24 * direct * shade, solidity);
  color = mix(color, plain, max(paper, material == 4 ? 0.0 : 1.0 - smoothstep(0.55, 0.85, build)));
  // Looking into a cut wall shows its far side. Painting that solid fills the wall in,
  // the way architects shade a section drawing.
  if (cut > 0.0 && material != 4 && dot(normalize(facing), toEye) < 0.0 && !isGround(material, height)) color = mix(vec3(0.07, 0.184, 0.13), color, 0.12);
  bool shell = material == 0 || material == 18 || (layer == 3 && material != 4);
  if (shell) {
    solid *= mix(1.0, 0.10 + 0.6 * edge, clear);
    color = mix(color, color * 0.75 + vec3(0.25, 0.27, 0.24), clear);
  }
  result = vec4(color * solid, solid);
}`;

export const LEAF_VERTEX = `${HEAD}
layout(location=0) in vec2 corner;
layout(location=1) in vec3 place; layout(location=2) in float size; layout(location=3) in uint layerType;
layout(location=4) in vec4 direction; layout(location=5) in vec4 baked;
${MOVE}
uniform mat4 camera; uniform mat4 sun; uniform float forShadow; uniform float bigger; uniform float landscaping;
out vec3 facing; out vec4 light; out vec3 world; out float along;
void main() {
  int layer = int(layerType) & 15; bool fern = layerType > 15u;
  vec3 at = place * (32767.0 / 1500.0);
  float grow = during(0.56 + 0.02 * at.y, 0.76 + 0.024 * at.y) * landscaping;
  float roll = (direction.w * 0.5 + 0.5) * 6.283;
  vec3 out1 = normalize(direction.xyz);
  vec3 side = normalize(cross(out1, vec3(sin(roll) * 0.6, 1.0, cos(roll) * 0.6)));
  vec3 up = cross(side, out1);
  float v = corner.y, u = corner.x;
  float wide = fern ? 0.055 * (1.0 - v * 0.8) : 0.34 * sin(3.1416 * pow(v * 0.94 + 0.03, 0.8));
  float s = size * grow * (fern ? 1.0 : bigger);
  float breeze = (sin(time * 1.1 + at.x * 0.9 + at.y * 0.6) + 0.5 * sin(time * 2.3 + roll * 3.0)) * 0.035 * v;
  vec3 bend = fern ? vec3(0.0, -0.85 * v * v, 0.0) : up * (-0.18 * v * v);
  vec3 p = at + s * (out1 * v + side * (u * wide + breeze) + up * abs(u) * wide * 0.45 + bend);
  p.y += lift(layer);
  facing = normalize(up + side * -u * 0.45 + out1 * 0.2 * v);
  light = baked; world = p; along = v;
  gl_Position = (forShadow > 0.5 ? sun : camera) * vec4(p, 1.0);
}`;

export const LEAF_FRAGMENT = `${HEAD}
in vec3 facing; in vec4 light; in vec3 world; in float along;
uniform vec3 eye; uniform float clay; uniform float paper; uniform float clear; uniform float build; uniform vec3 paperColor; uniform float forShadow;
out vec4 result;
${LIGHT}
void main() {
  if (forShadow > 0.5) { result = vec4(1.0); return; }
  vec3 n = normalize(facing);
  if (dot(n, eye - world) < 0.0) n = -n;
  float tint = light.b;
  vec3 paint = mix(vec3(0.050, 0.105, 0.022), vec3(0.345, 0.385, 0.060), tint * tint * 0.85 + 0.05) * (0.8 + 0.35 * along);
  paint = mix(paint, vec3(0.80, 0.73, 0.65), clay);
  float open = light.g * 1.6;
  float direct = max(dot(n, toSun), 0.0);
  float through = max(dot(-n, toSun), 0.0); // sunlight glowing through a thin leaf
  float shade = sunlight(world, vec3(0.0)) * leafShade(world.xz);
  vec3 lit = paint * (vec3(open) * skyTint * 1.15 + sunColor * shade * (direct + 0.12))
    + paint * vec3(1.25, 1.3, 0.45) * sunColor * shade * through * 0.65 * (1.0 - clay)
    + paint * (vec3(1.0, 0.70, 0.38) * light.a * 2.0 * lampPower + nearLight(world, n));
  vec3 color = mix(film(lit), paperColor, paper);
  result = vec4(color, 1.0);
}`;

// The surface normals as a picture. Edges in it become the drawn lines.
export const EDGE_FRAGMENT = `${HEAD}
flat in int material; flat in int layer; flat in int part; in float height; in vec3 world; in vec3 facing; out vec4 result;
${KINDS}
void main() { if (material == 4 || hidden(material, layer, part, height, world)) discard; result = vec4(normalize(facing) * 0.5 + 0.5, float(material) / 16.0); }`;

export const FULL_VERTEX = `${HEAD}
out vec2 at; void main() { at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0; gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }`;

export const LINES_FRAGMENT = `${HEAD}
in vec2 at; uniform sampler2D normals; uniform sampler2D depths; uniform vec3 lineColor; uniform float strength; uniform float drawn; uniform float width; uniform float near; uniform float far; out vec4 result;
float away(vec2 p) { float z = texture(depths, p).r * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
void main() {
  vec2 px = width / vec2(textureSize(normals, 0));
  vec4 a = texture(normals, at + px * vec2(-1, -1)), b = texture(normals, at + px * vec2(1, 1));
  vec4 c = texture(normals, at + px * vec2(1, -1)), d = texture(normals, at + px * vec2(-1, 1));
  float turn = length(a.xyz - b.xyz) + length(c.xyz - d.xyz);
  float here = away(at);
  float step1 = abs(away(at + px * vec2(-1, 0)) + away(at + px * vec2(1, 0)) - 2.0 * here) + abs(away(at + px * vec2(0, -1)) + away(at + px * vec2(0, 1)) - 2.0 * here);
  float line = clamp(smoothstep(0.32, 0.9, turn) * 0.8 + smoothstep(0.06, 0.35, step1 / here * 14.0), 0.0, 1.0);
  // The pen moves across the page while the drawing is being made.
  float pen = drawn * 1.35 - (at.x * 0.7 + (1.0 - at.y) * 0.3);
  line *= smoothstep(0.0, 0.12, pen);
  vec3 ink = mix(vec3(0.76, 0.59, 0.27), lineColor, smoothstep(0.02, 0.22, pen));
  result = vec4(ink, 1.0) * line * strength;
}`;

export const ROOM_FRAGMENT = `${HEAD}
in vec2 at; uniform sampler2D foliage; uniform vec3 high; uniform vec3 low; uniform vec2 shape; uniform float dapple; uniform float time; uniform vec2 light; uniform float glow; uniform float night; uniform vec2 behind; out vec4 result;
void main() {
  vec2 p = (at - 0.5) * shape;
  vec3 color = mix(low, high, smoothstep(0.0, 0.85, at.y));
  float sway = sin(time * 0.35) * 0.006;
  float a = texture(foliage, p * vec2(0.62, 0.78) + vec2(0.13 + sway, 0.32)).r;
  float b = texture(foliage, p * vec2(0.4, 0.5) + vec2(0.62, 0.05 - sway)).r;
  float where = smoothstep(0.95, 0.25, at.y) * 0.45 + smoothstep(0.55, 0.0, at.x) * 0.75;
  color *= 1.0 - vec3(0.55, 0.66, 0.80) * dapple * 0.27 * where * clamp(a + b * 0.8, 0.0, 1.0);
  // At dusk the lit rooms warm the air around the building.
  color += vec3(0.30, 0.19, 0.08) * night * exp(-dot((at - behind) * vec2(shape.x / shape.y, 1.5), (at - behind) * vec2(shape.x / shape.y, 1.5)) * 3.2);
  color += vec3(0.05, 0.04, 0.02) * glow * smoothstep(0.55, 0.0, length((at - light) * vec2(shape.x / shape.y, 1.0)));
  result = vec4(color, 1.0);
}`;

export const GROUND_VERTEX = `${HEAD}
uniform mat4 camera; out vec3 world;
void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; world = vec3(c.x * 34.0, -0.75, c.y * 26.0); gl_Position = camera * vec4(world, 1.0); }`;
export const GROUND_FRAGMENT = `${HEAD}
in vec3 world; uniform float build; uniform float paper; out vec4 result; ${LIGHT}
void main() {
  float here = smoothstep(0.0, 0.1, build);
  // How far this spot is from the edge of the base, which has two cut corners.
  vec2 past = max(vec2(abs(world.x) - 12.35, abs(world.z + 0.2) - 7.55), 0.0);
  float k = max(max(length(past), (world.x + world.z - 15.9) * 0.707), dot(world.xz, vec2(-0.6, 0.8)) - 10.6);
  float close = exp(-max(k, 0.0) * 1.1) * 0.55 + exp(-max(k, 0.0) * 0.3) * 0.22;
  float shadow = (1.0 - sunlight(world, vec3(0.0, 1.0, 0.0))) * 0.42 * clamp(length(sunColor), 0.0, 1.0);
  // Leaf shadows also fall across the floor of the room.
  shadow = max(shadow, (1.0 - leafShade(world.xz)) * 0.10 * clamp(length(sunColor), 0.0, 1.0) * (1.0 - paper));
  float dark = (1.0 - (1.0 - close) * (1.0 - shadow)) * here * (1.0 - 0.75 * paper) * smoothstep(15.0, 5.0, k);
  result = vec4(vec3(0.26, 0.18, 0.10) * dark, dark);
}`;
