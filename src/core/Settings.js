const KEY = 'gesturefx.settings.v1';

export const FINGERS = { thumb: 4, index: 8, middle: 12, ring: 16, pinky: 20 };

export const PROFILES = {
  low:      { label: 'Low (640x360)',      w: 640,  h: 360, fps: 30, faceEvery: 3 },
  balanced: { label: 'Balanced (960x540)', w: 960,  h: 540, fps: 30, faceEvery: 2 },
  high:     { label: 'High (1280x720)',    w: 1280, h: 720, fps: 30, faceEvery: 1 }
};

const combo = (a, b, enabled = false) => ({ id: `${a}-${b}`, a, b, enabled, contact: null, apart: null });

export const DEFAULTS = () => ({
  filterIndex: 0,
  intensity: 0.9,
  maskMode: 'frame', // full | frame | faceframe | face
  transitionMs: 600,
  showHands: true,
  showFaceMesh: true,
  particles: true,
  particleDensity: 0.5,
  camera: { source: 'phone', deviceId: '', phoneUrl: '' },
  recordMode: 'output',
  perf: { profile: 'balanced', renderScale: 1, numFaces: 2, delegate: 'GPU' },
  gesture: {
    sensitivity: 0.5, cooldownMs: 900, confirmMs: 120, requireFace: true,
    combos: [combo('thumb', 'thumb'), combo('index', 'index'), combo('middle', 'middle', true), combo('ring', 'ring'), combo('pinky', 'pinky')]
  }
});

function merge(base, extra) {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return extra === undefined ? base : extra;
  const out = { ...base };
  for (const k of Object.keys(extra || {})) out[k] = k in base ? merge(base[k], extra[k]) : extra[k];
  return out;
}

export class Settings {
  constructor() {
    this.listeners = new Set();
    this._t = 0;
    let stored = {};
    try { stored = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* ignore */ }
    this.data = merge(DEFAULTS(), stored);
  }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  save() {
    clearTimeout(this._t);
    this._t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* ignore */ } }, 200);
    this.listeners.forEach((fn) => fn(this.data));
  }
  reset() { this.data = merge(DEFAULTS(), {}); this.save(); }
  resetCalibration() {
    this.data.gesture.combos.forEach((c) => { c.contact = null; c.apart = null; });
    this.save();
  }
}
