import { clamp, damp, pointInQuad, palmCenter, vec } from './utils.js';

// Builds a rectangular holographic frame from two hands.
// Axis u runs from the left palm to the right palm (so the frame rotates with the hands).
// Extent is taken from both thumb tips and index tips (the "finger frame" gesture).
// Hand apparent size on each side gives a perspective-style trapezoid.
export class FrameController {
  constructor() { this.reset(); }

  reset() {
    const q = () => [vec(), vec(), vec(), vec()];
    this.state = { active: false, t: 0, corners: q(), draw: q(), center: vec(), width: 0, height: 0, angle: 0, faceInside: false, faceIndex: -1 };
    this.target = q();
    this.init = false; this.bothFrames = 0; this.lostMs = 0; this.insideCount = 0;
  }

  update(hands, faces, dt) {
    const s = this.state;
    const L = hands.Left, R = hands.Right;
    const both = !!(L && R);
    if (both) { this.bothFrames++; this.lostMs = 0; this._compute(L, R); }
    else { this.bothFrames = 0; this.lostMs += dt * 1000; }

    const want = both ? this.bothFrames >= 5 : (s.active && this.lostMs < 350);
    s.active = want && this.init;
    s.t = damp(s.t, s.active ? 1 : 0, s.active ? 9 : 7, dt);
    if (!s.active && s.t < 0.004) s.t = 0;

    if (this.init) {
      for (let i = 0; i < 4; i++) {
        const c = s.corners[i], t = this.target[i];
        const speed = Math.hypot(t.x - c.x, t.y - c.y);
        const k = 1 - Math.exp(-dt * clamp(12 + speed * 500, 12, 45));
        c.x += (t.x - c.x) * k; c.y += (t.y - c.y) * k;
      }
      const cx = s.corners.reduce((a, c) => a + c.x, 0) / 4, cy = s.corners.reduce((a, c) => a + c.y, 0) / 4;
      s.center.x = cx; s.center.y = cy;
      const e = 1 - Math.pow(1 - s.t, 3);
      const sc = 0.35 + 0.65 * e;
      for (let i = 0; i < 4; i++) { s.draw[i].x = cx + (s.corners[i].x - cx) * sc; s.draw[i].y = cy + (s.corners[i].y - cy) * sc; }
      s.width = Math.hypot(s.corners[1].x - s.corners[0].x, s.corners[1].y - s.corners[0].y);
      s.height = Math.hypot(s.corners[3].x - s.corners[0].x, s.corners[3].y - s.corners[0].y);
      s.angle = Math.atan2(s.corners[1].y - s.corners[0].y, s.corners[1].x - s.corners[0].x);
    }

    // face inside frame (debounced)
    let idx = -1;
    if (s.active) faces.forEach((f, i) => { if (idx < 0 && f.center && pointInQuad(f.center, s.corners)) idx = i; });
    this.insideCount = clamp(this.insideCount + (idx >= 0 ? 1 : -1), 0, 6);
    s.faceInside = this.insideCount >= 3;
    s.faceIndex = s.faceInside ? idx : -1;
    return s;
  }

  _compute(L, R) {
    const pL = palmCenter(L.lm), pR = palmCenter(R.lm);
    let ux = pR.x - pL.x, uy = pR.y - pL.y;
    const len = Math.hypot(ux, uy);
    if (len < 1e-3) return;
    ux /= len; uy /= len;
    const vx = -uy, vy = ux;

    let minU = 1e9, maxU = -1e9, minV = 1e9, maxV = -1e9;
    for (const p of [L.lm[4], L.lm[8], R.lm[4], R.lm[8]]) {
      const du = (p.x - pL.x) * ux + (p.y - pL.y) * uy;
      const dv = (p.x - pL.x) * vx + (p.y - pL.y) * vy;
      minU = Math.min(minU, du); maxU = Math.max(maxU, du); minV = Math.min(minV, dv); maxV = Math.max(maxV, dv);
    }
    let midV = (minV + maxV) / 2, halfH = Math.max((maxV - minV) / 2, 0.07);
    if (maxU - minU < 0.16) { const m = (minU + maxU) / 2; minU = m - 0.08; maxU = m + 0.08; }

    const avgSize = (L.size + R.size) / 2;
    const kL = clamp(1 + (L.size / avgSize - 1) * 0.8, 0.8, 1.25);
    const kR = clamp(1 + (R.size / avgSize - 1) * 0.8, 0.8, 1.25);
    const P = (uu, vv) => ({ x: pL.x + ux * uu + vx * vv, y: pL.y + uy * uu + vy * vv });
    const c = [P(minU, midV + halfH * kL), P(maxU, midV + halfH * kR), P(maxU, midV - halfH * kR), P(minU, midV - halfH * kL)];
    for (let i = 0; i < 4; i++) {
      this.target[i].x = c[i].x; this.target[i].y = c[i].y;
      if (!this.init) { this.state.corners[i].x = c[i].x; this.state.corners[i].y = c[i].y; }
    }
    this.init = true;
  }
}
