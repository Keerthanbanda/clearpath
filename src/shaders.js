// The programs that run on the graphics card. SUN is the direction light comes from.
export const SUN = [-0.5, 1, 0.42];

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
out vec3 paint; out vec3 facing; out vec3 spot; out float up;
void main() {
  vec3 world = corner * size + place;
  facing = normalize(normal / size);
  paint = mix(color, vec3(1.0), people * step(0.7, corner.y) * 0.45);
  vec4 seen = sun * vec4(world + facing * 0.22, 1.0);
  spot = seen.xyz * 0.5 + 0.5;
  up = world.y;
  gl_Position = camera * vec4(world, 1.0);
}`;
export const SOLID_FRAGMENT = `#version 300 es
precision highp float;
in vec3 paint; in vec3 facing; in vec3 spot; in float up; uniform vec3 toSun; uniform float indoors; out vec4 result;
${SHADOW}
void main() {
  vec3 n = normalize(facing);
  float sky = mix(0.66 + 0.12 * n.y, 0.84 + 0.07 * n.y + 0.06 * n.x, indoors);
  float corner = mix(0.86, 1.0, clamp(up / 1.6, 0.0, 1.0));
  float direct = max(dot(n, toSun), 0.0) * sunlight(spot);
  vec3 light = vec3(0.95, 1.0, 1.0) * sky * corner + vec3(0.42, 0.4, 0.36) * direct;
  result = vec4(paint * light, 1.0);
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
uniform sampler2D plan; uniform sampler2D heat; uniform float shown; out vec4 result;
${SHADOW}
void main() {
  vec4 base = texture(plan, at);
  if (base.a < 0.5) discard;
  vec4 hot = texture(heat, at);
  vec3 lit = base.rgb * mix(0.8, 1.0, sunlight(spot));
  result = vec4(mix(lit, hot.rgb / max(hot.a, 0.001), hot.a), 1.0) * shown;
}`;
