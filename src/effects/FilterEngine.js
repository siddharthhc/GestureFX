import * as THREE from 'three';
import Neon from './Neon.js';
import RGBGlitch from './RGBGlitch.js';
import PopArt from './PopArt.js';
import Halftone from './Halftone.js';
import Thermal from './Thermal.js';
import Wireframe from './Wireframe.js';
import Matrix from './Matrix.js';
import Noir from './Noir.js';
import Cartoon from './Cartoon.js';
import Holographic from './Holographic.js';
import Scanner from './Scanner.js';
import Pixel from './Pixel.js';

export const FILTER_LIST = [Neon, RGBGlitch, PopArt, Halftone, Thermal, Wireframe, Matrix, Noir, Cartoon, Holographic, Scanner, Pixel];

// Two stacked full-screen quads: the current filter (opaque) and the incoming filter (fading in).
export class FilterEngine {
  constructor(scene, shaderManager) {
    this.filters = FILTER_LIST;
    this.sm = shaderManager;
    this.index = 0;
    this.transition = null;
    this.geometry = new THREE.PlaneGeometry(2, 2);
    this.base = new THREE.Mesh(this.geometry, this.sm.material(this.filters[0]));
    this.over = new THREE.Mesh(this.geometry, this.sm.material(this.filters[0]));
    for (const [m, o] of [[this.base, 0], [this.over, 1]]) { m.frustumCulled = false; m.renderOrder = o; scene.add(m); }
    this.over.visible = false;
    this.onChange = null;
  }

  get current() { return this.filters[this.index]; }

  _finish() {
    if (!this.transition) return;
    this.base.material = this.sm.material(this.filters[this.index]);
    this.base.material.uniforms.uFade.value = 1;
    this.over.visible = false;
    this.transition = null;
  }

  set(i, ms = 600) {
    const n = this.filters.length;
    i = ((i % n) + n) % n;
    if (i === this.index) return;
    this._finish();
    const from = this.index;
    this.index = i;
    this.base.material = this.sm.material(this.filters[from]);
    this.base.material.uniforms.uFade.value = 1;
    this.over.material = this.sm.material(this.filters[i]);
    this.over.material.uniforms.uFade.value = 0;
    this.over.visible = true;
    this.transition = { t: 0, ms: Math.max(1, ms) };
    if (this.onChange) this.onChange(i, this.filters[i]);
  }

  next(ms) { this.set(this.index + 1, ms); }
  prev(ms) { this.set(this.index - 1, ms); }

  update(dt) {
    const tr = this.transition;
    if (!tr) return;
    tr.t += dt * 1000;
    const k = Math.min(1, tr.t / tr.ms);
    this.over.material.uniforms.uFade.value = k * k * (3 - 2 * k);
    if (k >= 1) this._finish();
  }

  dispose() { this.geometry.dispose(); }
}
