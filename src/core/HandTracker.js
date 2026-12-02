import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { smoothPoint } from './utils.js';

const MAX_MISS = 4; // keep a hand alive for a few detection frames to ride out flicker

// Coordinates leaving this class are "display world" coords:
//   x in [0, aspect] mirrored (selfie view), y in [0, 1] pointing UP.
export class HandTracker {
  static CONNECTIONS = HandLandmarker.HAND_CONNECTIONS;

  constructor() { this.lm = null; this.slots = { Left: null, Right: null }; this.delegate = 'GPU'; }

  async init({ wasmUrl, modelUrl, delegate = 'GPU' }) {
    const fileset = await FilesetResolver.forVisionTasks(wasmUrl);
    const make = (d) => HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: modelUrl, delegate: d },
      runningMode: 'VIDEO', numHands: 2,
      minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5
    });
    try { this.lm = await make(delegate); this.delegate = delegate; }
    catch (e) {
      if (delegate === 'GPU') { console.warn('Hand GPU delegate failed, using CPU', e); this.lm = await make('CPU'); this.delegate = 'CPU'; }
      else throw e;
    }
  }

  // Left / Right are by position in the mirrored view, not MediaPipe handedness (which flips with mirroring).
  detect(video, ts, aspect) {
    let res = null;
    try { res = this.lm.detectForVideo(video, ts); } catch (e) { console.warn('hand detect', e); }
    const found = [];
    for (const lms of (res && res.landmarks) || []) {
      const pts = lms.map((p) => ({ x: (1 - p.x) * aspect, y: 1 - p.y, z: p.z }));
      found.push({ pts, cx: pts.reduce((s, p) => s + p.x, 0) / pts.length });
    }
    found.sort((a, b) => a.cx - b.cx);

    const assign = { Left: null, Right: null };
    if (found.length >= 2) { assign.Left = found[0]; assign.Right = found[found.length - 1]; }
    else if (found.length === 1) {
      const f = found[0], l = this.slots.Left, r = this.slots.Right;
      let name;
      if (l && r) name = Math.abs(f.cx - l.cx) <= Math.abs(f.cx - r.cx) ? 'Left' : 'Right';
      else if (l) name = Math.abs(f.cx - l.cx) < aspect * 0.3 ? 'Left' : 'Right';
      else if (r) name = Math.abs(f.cx - r.cx) < aspect * 0.3 ? 'Right' : 'Left';
      else name = f.cx < aspect / 2 ? 'Left' : 'Right';
      assign[name] = f;
    }

    for (const name of ['Left', 'Right']) {
      const f = assign[name];
      let slot = this.slots[name];
      if (f) {
        if (!slot) slot = this.slots[name] = { lm: f.pts, miss: 0, cx: f.cx, size: 0.1 };
        else for (let i = 0; i < 21; i++) smoothPoint(slot.lm[i], f.pts[i], 0.4, 12);
        slot.miss = 0;
        slot.cx = slot.lm.reduce((s, p) => s + p.x, 0) / 21;
        slot.size = Math.hypot(slot.lm[0].x - slot.lm[9].x, slot.lm[0].y - slot.lm[9].y) || 0.1;
      } else if (slot) {
        slot.miss++;
        if (slot.miss > MAX_MISS) this.slots[name] = null;
      }
    }
    return this.slots;
  }

  reset() { this.slots = { Left: null, Right: null }; }
  dispose() { try { this.lm && this.lm.close(); } catch { /* ignore */ } this.lm = null; }
}
