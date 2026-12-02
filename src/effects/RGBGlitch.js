export default {
  id: 'glitch', name: 'RGB Chromatic Glitch', accent: '#ff2d6f',
  fragment: /* glsl */`
vec3 effect(vec2 uv, vec3 c) {
  float t = floor(uTime * 12.0);
  float band = floor(uv.y * 28.0);
  float on = step(0.78, hash12(vec2(band, t)));
  float shift = (hash12(vec2(band, t + 3.0)) - 0.5) * 0.12 * on;
  vec2 u = uv + vec2(shift, 0.0);
  float split = 0.006 + 0.022 * on;
  vec3 col = vec3(tex(u + vec2(split, 0.0)).r, tex(u).g, tex(u - vec2(split, 0.0)).b);
  col *= 0.92 + 0.08 * sin(uv.y / uTexel.y * 3.14159);
  col += on * 0.18 * vec3(1.0, 0.0, 0.4) * hash12(uv / uTexel + t);
  return col;
}`
};
