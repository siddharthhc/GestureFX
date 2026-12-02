import * as THREE from 'three';
import { VERT, FRAG_HEAD, FRAG_MAIN } from '../shaders/common.glsl.js';

// Builds filter materials. Every filter only supplies `vec3 effect(vec2 uv, vec3 src)`;
// masking to frame / face, mirroring and blending are shared.
export class ShaderManager {
  constructor(shared) {
    this.shared = shared;
    this.cache = new Map();
  }

  fragmentFor(effectGLSL) { return FRAG_HEAD + '\n' + effectGLSL + '\n' + FRAG_MAIN; }

  material(filter) {
    if (this.cache.has(filter.id)) return this.cache.get(filter.id);
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...this.shared, uFade: { value: 1 } }, // shared uniform objects are reused by reference
      vertexShader: VERT,
      fragmentShader: this.fragmentFor(filter.fragment),
      transparent: true, depthTest: false, depthWrite: false
    });
    this.cache.set(filter.id, mat);
    return mat;
  }

  dispose() { this.cache.forEach((m) => m.dispose()); this.cache.clear(); }
}
