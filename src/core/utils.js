export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const vec = (x = 0, y = 0) => ({ x, y });
export const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// Point inside convex quad given in consistent winding order.
export function pointInQuad(p, q) {
  let pos = false, neg = false;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4];
    const cr = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (cr > 0) pos = true; else if (cr < 0) neg = true;
  }
  return !(pos && neg);
}

export function palmCenter(lm) {
  let x = 0, y = 0;
  for (const i of [0, 5, 9, 13, 17]) { x += lm[i].x; y += lm[i].y; }
  return { x: x / 5, y: y / 5 };
}

// Adaptive exponential smoothing: calm when still, responsive when moving.
export function smoothPoint(dst, src, base = 0.4, gain = 12) {
  const speed = Math.hypot(src.x - dst.x, src.y - dst.y);
  const a = clamp(base + speed * gain, base, 0.95);
  dst.x += (src.x - dst.x) * a;
  dst.y += (src.y - dst.y) * a;
  dst.z = (dst.z ?? 0) + ((src.z ?? 0) - (dst.z ?? 0)) * a;
}
