export default {
  id: 'thermal', name: 'Thermal Vision', accent: '#ff7a00',
  fragment: /* glsl */`
vec3 heat(float t) {
  t = clamp(t, 0.0, 1.0) * 4.0;
  vec3 a = vec3(0.0, 0.0, 0.15), b = vec3(0.45, 0.0, 0.7), c2 = vec3(0.95, 0.1, 0.2), d = vec3(1.0, 0.75, 0.0), e = vec3(1.0, 1.0, 0.85);
  if (t < 1.0) return mix(a, b, t);
  if (t < 2.0) return mix(b, c2, t - 1.0);
  if (t < 3.0) return mix(c2, d, t - 2.0);
  return mix(d, e, t - 3.0);
}
vec3 effect(vec2 uv, vec3 c) {
  float l = luma(blur5(uv, 2.5));
  l = smoothstep(0.08, 0.92, l);
  l += (hash12(uv / uTexel + fract(uTime) * 50.0) - 0.5) * 0.04;
  vec3 col = heat(l);
  vec2 q = uv - 0.5;
  col *= 1.0 - dot(q, q) * 0.8;
  return col;
}`
};
