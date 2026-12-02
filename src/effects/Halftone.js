export default {
  id: 'halftone', name: 'Halftone Dots', accent: '#f5f0dc',
  fragment: /* glsl */`
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec3 effect(vec2 uv, vec3 c) {
  float size = 8.0;
  vec2 px = uv / uTexel;
  vec2 r = rot(px, 0.785398) / size;
  vec2 cell = floor(r) + 0.5;
  vec2 centerPx = rot(cell * size, -0.785398);
  vec3 sc = tex(centerPx * uTexel);
  float l = luma(sc);
  float radius = 0.12 + 0.62 * (1.0 - l);
  float d = length(fract(r) - 0.5);
  float inkDot = 1.0 - smoothstep(radius - 0.09, radius + 0.09, d);
  vec3 paper = vec3(0.97, 0.94, 0.86);
  return mix(paper, sc * 0.55, inkDot);
}`
};
