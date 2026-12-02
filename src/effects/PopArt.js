export default {
  id: 'popart', name: 'Pop Art', accent: '#ffd500',
  fragment: /* glsl */`
vec3 effect(vec2 uv, vec3 c) {
  float l = luma(blur5(uv, 1.5));
  float q = clamp(floor(l * 4.0), 0.0, 3.0);
  vec3 col = q < 0.5 ? vec3(0.06, 0.0, 0.22) : (q < 1.5 ? vec3(0.95, 0.1, 0.5) : (q < 2.5 ? vec3(1.0, 0.85, 0.0) : vec3(0.1, 0.9, 0.95)));
  vec2 f = fract(uv / uTexel / 7.0) - 0.5;
  float dots = (1.0 - smoothstep(0.28, 0.34, length(f))) * (1.0 - l) * 0.4;
  col = mix(col, vec3(0.0), dots);
  float e = smoothstep(0.2, 0.6, sobel(uv, 1.0));
  return mix(col, vec3(0.0), e);
}`
};
