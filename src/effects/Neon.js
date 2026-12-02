export default {
  id: 'neon', name: 'Cyberpunk Neon', accent: '#18e4ff',
  fragment: /* glsl */`
vec3 effect(vec2 uv, vec3 c) {
  float e = smoothstep(0.08, 0.5, sobel(uv, 1.5));
  float wide = smoothstep(0.05, 0.6, sobel(uv, 4.0));
  float l = luma(c);
  vec3 pal = mix(vec3(0.0, 1.0, 0.9), vec3(1.0, 0.1, 0.8), smoothstep(0.2, 0.8, l + 0.25 * sin(uTime + uv.y * 6.0)));
  vec3 col = c * vec3(0.18, 0.12, 0.34);
  col += pal * (e * 1.7 + wide * 0.55);
  col += vec3(0.5, 0.0, 1.0) * 0.12 * (0.5 + 0.5 * sin(uTime * 2.0));
  return col;
}`
};
