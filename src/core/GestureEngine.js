import { FINGERS } from './Settings.js';
import { median } from './utils.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const comboLabel = (c) => `L ${cap(c.a)} + R ${cap(c.b)}`;

// Detects fingertip contact between the two hands.
// Distance is normalised by hand size (wrist -> middle MCP) so it works at any camera distance.
export class GestureEngine {
  constructor(settings) {
    this.settings = settings;
    this.touchStart = null; this.latched = false; this.releaseSince = null; this.cooldownUntil = 0;
    this.calib = { active: false, kind: null, comboId: null, samples: [], start: 0, duration: 1800, progress: 0, message: '' };
    this.result = { status: 'idle', label: 'No gesture', progress: 0, fired: false, measures: [], cooldownLeft: 0, point: null };
  }

  get cfg() { return this.settings.data.gesture; }

  threshold(c) {
    const s = this.cfg.sensitivity;
    if (c.contact != null && c.apart != null) return c.contact + Math.max(0.05, c.apart - c.contact) * (0.15 + 0.5 * s);
    if (c.contact != null) return c.contact * (1.3 + 1.2 * s) + 0.04;
    return 0.14 + 0.4 * s;
  }

  startCalibration(comboId, kind, duration = 1800) {
    this.calib = { active: true, kind, comboId, samples: [], start: performance.now(), duration, progress: 0,
      message: kind === 'contact' ? 'Touch the fingertips together and hold…' : 'Hold both hands apart, fingers open…' };
  }

  _measure(c, L, R) {
    const A = L.lm[FINGERS[c.a]], B = R.lm[FINGERS[c.b]];
    const size = (L.size + R.size) / 2;
    return { id: c.id, label: comboLabel(c), a: A, b: B, d: Math.hypot(A.x - B.x, A.y - B.y) / size, thr: this.threshold(c) };
  }

  update(hands, now) {
    const cfg = this.cfg, L = hands.Left, R = hands.Right;
    const both = !!(L && R);
    const r = { status: 'idle', label: 'No gesture', progress: 0, fired: false, firedLabel: '', measures: [], cooldownLeft: Math.max(0, this.cooldownUntil - now), point: null };

    if (!both) {
      this.touchStart = null;
      if (this.latched) { this.releaseSince ??= now; if (now - this.releaseSince > 150) { this.latched = false; this.releaseSince = null; } }
      r.status = 'need-hands'; r.label = 'Show both hands';
      this._calibTick(null, now, r);
      return (this.result = r);
    }

    const combos = cfg.combos.filter((c) => c.enabled);
    r.measures = combos.map((c) => this._measure(c, L, R));
    r.measures.forEach((m) => { m.touching = m.d < m.thr; m.holding = m.d < m.thr * 1.35; });
    this._calibTick(cfg.combos, now, r, L, R);

    const touching = r.measures.filter((m) => m.touching);
    const best = [...r.measures].sort((a, b) => a.d / a.thr - b.d / b.thr)[0];
    if (best) r.point = { x: (best.a.x + best.b.x) / 2, y: (best.a.y + best.b.y) / 2 };

    if (this.latched) {
      if (!r.measures.some((m) => m.holding)) {
        this.releaseSince ??= now;
        if (now - this.releaseSince > 150) { this.latched = false; this.releaseSince = null; }
      } else this.releaseSince = null;
      r.status = now < this.cooldownUntil ? 'cooldown' : 'held';
      r.label = r.status === 'cooldown' ? 'Cooldown' : 'Release fingers';
    } else if (now < this.cooldownUntil) {
      r.status = 'cooldown'; r.label = 'Cooldown';
    } else if (touching.length) {
      this.touchStart ??= now;
      r.progress = Math.min(1, (now - this.touchStart) / Math.max(1, cfg.confirmMs));
      r.label = touching[0].label + ' contact';
      r.status = 'confirming';
      if (r.progress >= 1) {
        r.fired = true; r.firedLabel = touching[0].label; r.status = 'fired';
        this.latched = true; this.touchStart = null; this.cooldownUntil = now + cfg.cooldownMs;
      }
    } else {
      this.touchStart = null;
      r.status = best && best.d < best.thr * 1.8 ? 'approaching' : 'ready';
      r.label = r.status === 'approaching' ? 'Almost touching' : 'Ready';
    }
    return (this.result = r);
  }

  _calibTick(combos, now, r, L, R) {
    const c = this.calib;
    if (!c.active) return;
    const elapsed = now - c.start;
    c.progress = Math.min(1, elapsed / c.duration);
    if (combos && L && R) {
      const combo = combos.find((x) => x.id === c.comboId);
      if (combo) c.samples.push(this._measure(combo, L, R).d);
    }
    if (elapsed >= c.duration) {
      c.active = false;
      if (c.samples.length < 10) { c.message = 'Not enough data. Keep both hands visible and try again.'; return; }
      const combo = this.cfg.combos.find((x) => x.id === c.comboId);
      const v = median(c.samples);
      combo[c.kind] = v;
      c.message = `${c.kind === 'contact' ? 'Touch' : 'Apart'} recorded: ${v.toFixed(2)}`;
      this.latched = true; // avoid firing right after calibration
      this.settings.save();
    }
  }
}
