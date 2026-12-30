// The programs that run on the graphics card, and the light they draw with.
// Colors are red, green, blue. `from` is where the sun stands.
export const SCHOOL_LIGHTS = {
  morning: { sun: [0.46, 0.4, 0.3], sky: [0.93, 0.95, 0.96], from: [-0.5, 1, 0.42] },
  noon: { sun: [0.38, 0.37, 0.34], sky: [1, 1, 1], from: [-0.16, 1.3, 0.1] },
  evening: { sun: [0.5, 0.36, 0.2], sky: [0.82, 0.77, 0.74], from: [-0.95, 0.62, 0.3] },
};

const SHADOW = `
uniform highp sampler2DShadow shadows;
float sunlight(vec3 spot) {
  if (any(lessThan(spot, vec3(0.0))) || any(greaterThan(spot, vec3(1.0)))) return 1.0;
  float light = 0.0;
  vec2 texel = 1.0 / vec2(textureSize(shadows, 0));
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++)
    light += texture(shadows, vec3(spot.xy + vec2(x, y) * texel * 1.4, spot.z));
  return light / 9.0;
}`;

const ITEM = `#version 300 es
layout(location=0) in vec3 corner; layout(location=1) in vec3 normal;
layout(location=2) in vec3 place; layout(location=3) in vec3 size; layout(location=4) in vec3 color;`;

export const DEPTH_VERTEX = `${ITEM}
uniform mat4 sun;
void main() { gl_Position = sun * vec4(corner * size + place, 1.0); }`;
export const DEPTH_FRAGMENT = `#version 300 es
precision mediump float; void main() {}`;

export const SOLID_VERTEX = `${ITEM}
uniform mat4 camera; uniform mat4 sun; uniform float people;
out vec3 paint; out vec3 facing; out vec3 spot; out vec3 inside; out vec3 whole; out vec3 at; out float up;
void main() {
  inside = corner; whole = size;
  vec3 world = corner * size + place;
  facing = normalize(normal / size);
  paint = mix(color, vec3(1.0), people * step(0.7, corner.y) * 0.45);
  vec4 seen = sun * vec4(world + facing * 0.22, 1.0);
  spot = seen.xyz * 0.5 + 0.5;
  up = world.y; at = world;
  gl_Position = camera * vec4(world, 1.0);
}`;
export const SOLID_FRAGMENT = `#version 300 es
precision highp float;
in vec3 paint; in vec3 facing; in vec3 spot; in vec3 inside; in vec3 whole; in vec3 at; in float up;
uniform vec3 toSun; uniform vec3 sunColor; uniform vec3 skyColor; uniform float indoors; uniform float people; uniform float lines; uniform float paper; uniform float alpha; out vec4 result;
${SHADOW}
float speck(vec3 p) { return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
// 1 on the edges of a box, measured in pixels so lines stay thin at any size.
float edge(vec3 n) {
  vec3 away = (0.5 - abs(inside - vec3(0.0, 0.5, 0.0))) * whole / max(fwidth(inside * whole), 1e-5) + step(0.5, abs(n)) * 1e5;
  return 1.0 - smoothstep(0.7, 1.7, min(away.x, min(away.y, away.z)));
}
void main() {
  vec3 n = normalize(facing);
  float sky = mix(0.66 + 0.12 * n.y, 0.84 + 0.07 * n.y + 0.06 * n.x, indoors);
  float corner = mix(0.86, 1.0, clamp(up / 1.6, 0.0, 1.0));
  float direct = max(dot(n, toSun), 0.0) * sunlight(spot);
  // Cool light from the sky, warm light from the sun, a little warmth off the floor.
  vec3 light = skyColor * sky * corner + sunColor * direct + vec3(0.06, 0.04, 0.02) * (1.0 - corner);
  float grain = (speck(at * 5.0) + speck(at * 11.0) - 1.0) * 0.022 * (1.0 - people); // fine concrete
  vec3 color = mix(paint * (light + grain), paint, paper * 0.92);
  color = mix(color, vec3(0.07, 0.184, 0.13), edge(n) * lines * (1.0 - people));
  float solid = mix(alpha, 1.0, edge(n) * lines * 0.8);
  result = vec4(color * solid, solid);
}`;

export const FLOOR_VERTEX = `#version 300 es
layout(location=0) in vec2 corner; uniform mat4 camera; uniform mat4 sun; uniform vec2 size;
out vec2 at; out vec3 spot;
void main() {
  vec4 world = vec4((corner.x - 0.5) * size.x, 0.03, (corner.y - 0.5) * size.y, 1.0);
  at = corner;
  spot = (sun * (world + vec4(0.0, 0.2, 0.0, 0.0))).xyz * 0.5 + 0.5;
  gl_Position = camera * world;
}`;
export const FLOOR_FRAGMENT = `#version 300 es
precision highp float; in vec2 at; in vec3 spot;
uniform sampler2D plan; uniform sampler2D heat; uniform float shown; uniform float paper; uniform float clay; uniform vec3 tone; out vec4 result;
${SHADOW}
void main() {
  vec4 base = texture(plan, at);
  if (base.a < 0.5) discard;
  vec4 hot = texture(heat, at);
  base.rgb = mix(base.rgb, vec3(0.80, 0.71, 0.60), clay * 0.85);
  base.rgb = mix(base.rgb, vec3(1.0, 0.976, 0.941), paper);
  vec3 lit = base.rgb * mix(tone, vec3(1.0), paper) * mix(mix(vec3(0.8, 0.77, 0.75), vec3(1.0), paper), vec3(1.0), sunlight(spot));
  result = vec4(mix(lit, hot.rgb / max(hot.a, 0.001), hot.a), 1.0) * shown;
}`;
