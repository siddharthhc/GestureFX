export default {
  id: 'scanner', name: 'Cyber Scanner', accent: '#00ffc8',
  fragment: /* glsl */`
vec3 effect(vec2 uv, vec3 c) {
  float y = mix(uBoxY.x, uBoxY.y, fract(uTime * 0.4));
  float e = smoothstep(0.08, 0.5, sobel(uv, 1.2));
  float line = exp(-abs(uv.y - y) * 70.0);
  vec3 scanned = vec3(0.02, 0.1, 0.12) + vec3(0.0, 1.0, 0.7) * e + c * 0.25;
  vec3 pending = c * 0.8;
  vec3 col = mix(pending, scanned, step(uv.y, y));
  vec2 g = abs(fract(uv / uTexel / 32.0) - 0.5);
  col += vec3(0.0, 0.8, 1.0) * (1.0 - smoothstep(0.0, 0.03, min(g.x, g.y))) * 0.18;
  col += vec3(0.4, 1.0, 0.9) * line * 1.5;
  col += vec3(0.0, 0.6, 0.8) * exp(-max(0.0, y - uv.y) * 8.0) * step(uv.y, y) * 0.15;
  return col;
}`
};
