import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { smoothPoint, clamp } from './utils.js';

const MAX_MISS = 5;
const avg = (lm, ids) => ({ x: ids.reduce((s, i) => s + lm[i].x, 0) / ids.length, y: ids.reduce((s, i) => s + lm[i].y, 0) / ids.length });
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class FaceTracker {
  static TESSELATION = FaceLandmarker.FACE_LANDMARKS_TESSELATION;

  constructor() { this.lm = null; this.slots = []; this.delegate = 'GPU'; }

  async init({ wasmUrl, modelUrl, delegate = 'GPU', numFaces = 2 }) {
    this.numFaces = numFaces;
    const fileset = await FilesetResolver.forVisionTasks(wasmUrl);
    const make = (dg) => FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: modelUrl, delegate: dg },
      runningMode: 'VIDEO', numFaces,
      minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      outputFaceBlendshapes: false, outputFacialTransformationMatrixes: false
    });
    try { this.lm = await make(delegate); this.delegate = delegate; }
    catch (e) {
      if (delegate === 'GPU') { console.warn('Face GPU delegate failed, using CPU', e); this.lm = await make('CPU'); this.delegate = 'CPU'; }
      else throw e;
    }
  }

  // Returns array of faces (world coords, smoothed) with derived geometry.
  detect(video, ts, aspect) {
    let res = null;
    try { res = this.lm.detectForVideo(video, ts); } catch (e) { console.warn('face detect', e); }
    const found = [];
    for (const lms of (res && res.faceLandmarks) || []) {
      const pts = lms.map((p) => ({ x: (1 - p.x) * aspect, y: 1 - p.y, z: p.z }));
      found.push({ pts, cx: pts[1].x });
    }
    found.sort((a, b) => a.cx - b.cx);

    for (let i = 0; i < Math.max(found.length, this.slots.length); i++) {
      const f = found[i];
      let slot = this.slots[i];
      if (f) {
        if (!slot || slot.lm.length !== f.pts.length) slot = this.slots[i] = { lm: f.pts, miss: 0 };
        else for (let k = 0; k < f.pts.length; k++) smoothPoint(slot.lm[k], f.pts[k], 0.45, 10);
        slot.miss = 0;
        this._derive(slot);
      } else if (slot) {
        slot.miss++;
      }
    }
    this.slots = this.slots.filter((s, i) => i < found.length || s.miss <= MAX_MISS);
    return this.slots;
  }

  _derive(face) {
    const lm = face.lm;
    const width = d(lm[234], lm[454]);
    const height = d(lm[10], lm[152]);
    const cheekMid = avg(lm, [234, 454]);
    const vMid = avg(lm, [10, 152]);
    face.center = { x: (cheekMid.x + vMid.x) / 2, y: (cheekMid.y + vMid.y) / 2 };
    face.radii = { x: width / 2 * 1.08, y: height / 2 * 1.18 };
    face.width = width; face.height = height; face.area = width * height;

    // roll from outer eye corners, in display space
    let a = lm[33], b = lm[263];
    if (a.x > b.x) [a, b] = [b, a];
    face.roll = Math.atan2(b.y - a.y, b.x - a.x);

    // approximate yaw/pitch (degrees) from nose offset
    const nose = lm[1];
    face.yaw = Math.asin(clamp((nose.x - cheekMid.x) / (width / 2 || 1), -1, 1)) * 57.3;
    face.pitch = clamp(-(nose.y - vMid.y) / (height || 1) * 140, -60, 60);

    face.regions = {
      leftEye: avg(lm, [33, 133, 159, 145]), rightEye: avg(lm, [362, 263, 386, 374]),
      mouth: avg(lm, [61, 291, 13, 14]), nose: { x: nose.x, y: nose.y }, forehead: lm[10], chin: lm[152]
    };
  }

  reset() { this.slots = []; }
  dispose() { try { this.lm && this.lm.close(); } catch { /* ignore */ } this.lm = null; }
}
