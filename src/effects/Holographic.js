export default {
  id: 'holographic', name: 'Holographic Face', accent: '#7df9ff',
  fragment: /* glsl */`
vec3 effect(vec2 uv, vec3 c) {
  float l = luma(c);
  float e = smoothstep(0.05, 0.4, sobel(uv, 1.5));
  float scan = 0.75 + 0.25 * sin(uv.y / uTexel.y * 1.6 - uTime * 8.0);
  float flick = 0.9 + 0.1 * sin(uTime * 30.0) * hash12(vec2(floor(uTime * 20.0), 1.0));
  float sy = mix(uBoxY.x, uBoxY.y, fract(uTime * 0.35));
  float sweep = exp(-pow((uv.y - sy) * 10.0, 2.0));
  vec3 split = vec3(tex(uv + vec2(0.004, 0.0)).r, c.g, tex(uv - vec2(0.004, 0.0)).b);
  vec3 col = mix(vec3(0.1, 0.9, 1.0), vec3(0.7, 0.3, 1.0), l * 0.5) * (0.2 + l * 0.9);
  col = col * 0.7 + split * vec3(0.2, 0.5, 0.6) * 0.5;
  col += vec3(0.2, 1.0, 1.0) * e * 0.9 + vec3(0.6, 0.3, 1.0) * sweep * 0.5;
  return col * scan * flick;
}`
};
