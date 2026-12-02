export default {
  id: 'pixel', name: 'Pixel Distortion', accent: '#a35bff',
  fragment: /* glsl */`
vec3 effect(vec2 uv, vec3 c) {
  float size = 10.0;
  vec2 px = uv / uTexel;
  vec2 cell = floor(px / size);
  float tk = floor(uTime * 6.0);
  float n = hash12(cell + tk);
  vec2 jit = (vec2(hash12(cell + 1.7 + tk), hash12(cell + 9.3 + tk)) - 0.5) * size * step(0.93, n) * 4.0;
  vec3 s = tex(((cell + 0.5) * size + jit) * uTexel);
  s = floor(s * 5.0 + 0.5) / 5.0;
  vec2 f = fract(px / size);
  float edge = step(f.x, 0.08) + step(f.y, 0.08);
  return s * (1.0 - 0.15 * min(edge, 1.0));
}`
};
