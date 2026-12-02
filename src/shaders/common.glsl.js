export const VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0); // full-screen quad in clip space
}`;

// Shared header for every filter fragment shader.
// Display world space: p = (vUv.x * uAspect, vUv.y), y up. Video is sampled mirrored.
export const FRAG_HEAD = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uTime;
uniform float uIntensity;
uniform float uAspect;
uniform float uFade;
uniform float uMaskMode;   // 0 full, 1 frame, 2 face inside frame, 3 face only
uniform float uFrameT;
uniform vec2 uC[4];        // frame corners, clockwise TL TR BR BL
uniform vec4 uFace;        // center.xy radii.zw
uniform float uFaceRoll;
uniform float uFaceOn;
uniform vec2 uBoxY;        // vertical extent of the active region (0..1)

vec3 tex(vec2 uv) { return texture2D(uTex, uv).rgb; }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float sobel(vec2 uv, float k) {
  vec2 t = uTexel * k;
  float tl = luma(tex(uv + vec2(-t.x,  t.y))), tc = luma(tex(uv + vec2(0.0,  t.y))), tr = luma(tex(uv + vec2(t.x,  t.y)));
  float ml = luma(tex(uv + vec2(-t.x, 0.0))),                                        mr = luma(tex(uv + vec2(t.x, 0.0)));
  float bl = luma(tex(uv + vec2(-t.x, -t.y))), bc = luma(tex(uv + vec2(0.0, -t.y))), br = luma(tex(uv + vec2(t.x, -t.y)));
  float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
  float gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
  return length(vec2(gx, gy));
}
vec3 blur5(vec2 uv, float k) {
  vec2 t = uTexel * k;
  return (tex(uv) * 2.0 + tex(uv + vec2(t.x, 0.0)) + tex(uv - vec2(t.x, 0.0)) + tex(uv + vec2(0.0, t.y)) + tex(uv - vec2(0.0, t.y))) / 6.0;
}
float edgeDist(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return (e.x * (p.y - a.y) - e.y * (p.x - a.x)) / max(length(e), 1e-5);
}
float frameMask(vec2 p) {
  float d0 = edgeDist(p, uC[0], uC[1]);
  float d1 = edgeDist(p, uC[1], uC[2]);
  float d2 = edgeDist(p, uC[2], uC[3]);
  float d3 = edgeDist(p, uC[3], uC[0]);
  float d = -max(max(d0, d1), max(d2, d3));
  return smoothstep(0.0, 0.012, d) * uFrameT;
}
float faceMask(vec2 p) {
  vec2 q = p - uFace.xy;
  float c = cos(uFaceRoll), s = sin(uFaceRoll);
  q = vec2(c * q.x + s * q.y, -s * q.x + c * q.y);
  q /= max(uFace.zw, vec2(1e-4));
  return (1.0 - smoothstep(0.85, 1.05, length(q))) * uFaceOn;
}
float region(vec2 p) {
  if (uMaskMode < 0.5) return 1.0;
  if (uMaskMode < 1.5) return frameMask(p);
  if (uMaskMode < 2.5) return frameMask(p) * faceMask(p);
  return faceMask(p);
}
// 0..1 position inside the active region's vertical extent
float regionY(vec2 uv) { return clamp((uv.y - uBoxY.x) / max(uBoxY.y - uBoxY.x, 1e-3), 0.0, 1.0); }
`;

export const FRAG_MAIN = /* glsl */`
void main() {
  vec2 uv = vec2(1.0 - vUv.x, vUv.y);       // mirrored sampling
  vec3 src = tex(uv);
  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  float m = region(p) * uIntensity;
  vec3 col = src;
  if (m > 0.002) col = mix(src, clamp(effect(uv, src), 0.0, 1.0), m);
  gl_FragColor = vec4(col, uFade);
}
`;
