export default {
  id: 'wireframe', name: 'Digital Wireframe', accent: '#39ff88',
  fragment: /* glsl */`
vec3 effect(vec2 uv, vec3 c) {
  float l = luma(c);
  float line = smoothstep(0.1, 0.45, sobel(uv, 1.0));
  vec2 f = abs(fract(uv / uTexel / 24.0) - 0.5);
  float grid = smoothstep(0.46, 0.5, max(f.x, f.y));
  float cont = smoothstep(0.92, 1.0, sin(l * 40.0 + uTime * 2.0));
  vec3 col = vec3(0.0, 0.03, 0.02) + vec3(0.0, 0.25, 0.12) * l * 0.6;
  col += vec3(0.1, 1.0, 0.5) * line * 1.2;
  col += vec3(0.0, 0.6, 0.3) * grid * (0.25 + 0.5 * l);
  col += vec3(0.0, 0.8, 0.4) * cont * 0.25;
  return col;
}`
};
