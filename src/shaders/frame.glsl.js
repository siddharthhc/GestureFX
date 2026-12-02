export const FRAME_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform float uTime, uAspect, uFrameT, uFaceIn, uFlash;
uniform vec2 uC[4];
uniform vec2 uBoxY;

float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
float edgeDist(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return (e.x * (p.y - a.y) - e.y * (p.x - a.x)) / max(length(e), 1e-5);
}
float bracket(vec2 p, vec2 c, vec2 a, vec2 b) {
  float L = 0.055;
  return min(sdSeg(p, c, c + normalize(a - c) * L), sdSeg(p, c, c + normalize(b - c) * L));
}
void main() {
  if (uFrameT < 0.005) { gl_FragColor = vec4(0.0); return; }
  vec2 p = vec2(vUv.x * uAspect, vUv.y);

  float edge = min(min(sdSeg(p, uC[0], uC[1]), sdSeg(p, uC[1], uC[2])), min(sdSeg(p, uC[2], uC[3]), sdSeg(p, uC[3], uC[0])));
  float br = min(min(bracket(p, uC[0], uC[1], uC[3]), bracket(p, uC[1], uC[2], uC[0])),
                 min(bracket(p, uC[2], uC[3], uC[1]), bracket(p, uC[3], uC[0], uC[2])));
  float cg = 0.0;
  for (int i = 0; i < 4; i++) cg += exp(-length(p - uC[i]) * 55.0);

  vec3 cyan = vec3(0.05, 0.9, 1.0), green = vec3(0.25, 1.0, 0.45), purple = vec3(0.65, 0.3, 1.0);
  vec3 col = mix(cyan, green, uFaceIn);
  col = mix(col, vec3(1.0), uFlash * 0.75);

  float flow = 0.55 + 0.45 * sin(dot(p, vec2(55.0, 55.0)) - uTime * 7.0);
  float line = (1.0 - smoothstep(0.0, 0.0028, edge)) * (0.35 + 0.35 * flow);
  float glow = exp(-edge * 75.0) * 0.28;
  float brk = (1.0 - smoothstep(0.0, 0.0065, br)) * 1.1 + exp(-br * 90.0) * 0.4;

  float d = -max(max(edgeDist(p, uC[0], uC[1]), edgeDist(p, uC[1], uC[2])), max(edgeDist(p, uC[2], uC[3]), edgeDist(p, uC[3], uC[0])));
  float inside = smoothstep(0.0, 0.004, d);
  vec2 g = abs(fract(p * 22.0) - 0.5);
  float grid = (1.0 - smoothstep(0.0, 0.03, min(g.x, g.y))) * 0.07;
  float scan = 0.02 + 0.02 * sin(p.y * 520.0 - uTime * 12.0);
  float sweepY = mix(uBoxY.x, uBoxY.y, fract(uTime * 0.5));
  float sweep = exp(-pow((vUv.y - sweepY) * 45.0, 2.0)) * 0.22;
  vec3 fill = (mix(cyan, purple, vUv.y) * (grid + scan) + col * sweep) * inside;

  vec3 outc = col * (line + glow + brk + cg * 0.7) + fill;
  float a = clamp(line + glow + brk + cg * 0.7 + (grid + scan + sweep) * inside, 0.0, 1.0) * uFrameT;
  gl_FragColor = vec4(outc, a);
}`;
