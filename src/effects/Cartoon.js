export default {
  id: 'cartoon', name: 'Cartoon', accent: '#ff9f1c',
  fragment: /* glsl */`
vec3 effect(vec2 uv, vec3 c) {
  vec3 b = blur5(uv, 1.5);
  vec3 q = floor(b * 5.0 + 0.5) / 5.0;
  q = mix(q, b, 0.15);
  float l = luma(q);
  q = mix(vec3(l), q, 1.45);
  float e = smoothstep(0.12, 0.35, sobel(uv, 1.2));
  return q * (1.0 - e * 0.95);
}`
};
