export default {
  id: 'matrix', name: 'Matrix Effect', accent: '#1aff5c',
  fragment: /* glsl */`
vec3 effect(vec2 uv, vec3 c) {
  vec2 res = 1.0 / uTexel;
  float cellPx = 14.0;
  vec2 cuv = floor(uv * res / cellPx);
  vec2 loc = fract(uv * res / cellPx);
  vec3 s = tex((cuv + 0.5) * cellPx * uTexel);
  float l = luma(s);
  float speed = 0.5 + hash12(vec2(cuv.x, 1.0)) * 1.5;
  float off = hash12(vec2(cuv.x, 5.0)) * 50.0;
  float rows = res.y / cellPx;
  float v = fract(cuv.y / rows + uTime * speed * 0.3 + off);
  float trail = pow(v, 4.0);
  vec2 gp = floor(loc * vec2(3.0, 5.0));
  float gl = step(0.5, hash12(gp + cuv * 3.1 + floor(uTime * speed * 3.0) * 7.0));
  vec2 m = step(vec2(0.1), loc) * step(loc, vec2(0.9));
  gl *= m.x * m.y;
  float bright = gl * (0.25 + trail * 1.2) * (0.3 + l * 1.4);
  vec3 col = vec3(0.0, 0.04, 0.0) + vec3(0.1, 1.0, 0.35) * bright;
  col += vec3(0.6, 1.0, 0.7) * step(0.97, v) * gl;
  return col;
}`
};
