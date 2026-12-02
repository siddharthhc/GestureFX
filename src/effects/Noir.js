export default {
  id: 'noir', name: 'Black & White Noir', accent: '#e8e8f0',
  fragment: /* glsl */`
vec3 effect(vec2 uv, vec3 c) {
  float l = pow(luma(c), 1.15);
  l = smoothstep(0.05, 0.95, l);
  l += (hash12(uv / uTexel + fract(uTime) * 100.0) - 0.5) * 0.12;
  vec2 q = uv - 0.5;
  l *= 1.0 - dot(q, q) * 1.3;
  l += 0.04 * sin(uv.y * 900.0);
  return vec3(l);
}`
};
