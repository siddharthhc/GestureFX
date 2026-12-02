import * as THREE from 'three';
import { FaceTracker } from '../core/FaceTracker.js';

const MAX_FACES = 2;

// Draws the face tessellation mesh and region markers as GPU line / point primitives.
export class FaceRenderer {
  constructor(scene) {
    this.conns = FaceTracker.TESSELATION;
    this.linePos = new Float32Array(MAX_FACES * this.conns.length * 2 * 3);
    this.lineGeo = new THREE.BufferGeometry();
    this.lineGeo.setAttribute('position', new THREE.BufferAttribute(this.linePos, 3).setUsage(THREE.DynamicDrawUsage));
    this.lineGeo.setDrawRange(0, 0);
    this.lineMat = new THREE.LineBasicMaterial({ color: 0x39ff88, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false });
    this.lines = new THREE.LineSegments(this.lineGeo, this.lineMat);
    this.lines.frustumCulled = false; this.lines.renderOrder = 5;

    this.ptPos = new Float32Array(MAX_FACES * 5 * 3);
    this.ptGeo = new THREE.BufferGeometry();
    this.ptGeo.setAttribute('position', new THREE.BufferAttribute(this.ptPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.ptGeo.setDrawRange(0, 0);
    this.ptMat = new THREE.PointsMaterial({ color: 0xffffff, size: 7, sizeAttenuation: false, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false });
    this.points = new THREE.Points(this.ptGeo, this.ptMat);
    this.points.frustumCulled = false; this.points.renderOrder = 6;

    scene.add(this.lines, this.points);
    this.visible = true;
  }

  setColor(hex) { this.lineMat.color.set(hex); }
  setVisible(v) { this.visible = v; this.lines.visible = v; this.points.visible = v; }

  update(faces) {
    if (!this.visible) return;
    const n = Math.min(faces.length, MAX_FACES);
    let o = 0, q = 0;
    for (let f = 0; f < n; f++) {
      const lm = faces[f].lm;
      for (let i = 0; i < this.conns.length; i++) {
        const a = lm[this.conns[i].start], b = lm[this.conns[i].end];
        this.linePos[o++] = a.x; this.linePos[o++] = a.y; this.linePos[o++] = 0;
        this.linePos[o++] = b.x; this.linePos[o++] = b.y; this.linePos[o++] = 0;
      }
      const r = faces[f].regions;
      for (const p of [r.leftEye, r.rightEye, r.mouth, r.nose, r.forehead]) { this.ptPos[q++] = p.x; this.ptPos[q++] = p.y; this.ptPos[q++] = 0; }
    }
    this.lineGeo.attributes.position.needsUpdate = true;
    this.lineGeo.setDrawRange(0, n * this.conns.length * 2);
    this.ptGeo.attributes.position.needsUpdate = true;
    this.ptGeo.setDrawRange(0, n * 5);
  }

  dispose() { this.lineGeo.dispose(); this.lineMat.dispose(); this.ptGeo.dispose(); this.ptMat.dispose(); }
}
