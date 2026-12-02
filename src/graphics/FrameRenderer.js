import * as THREE from 'three';
import { VERT } from '../shaders/common.glsl.js';
import { FRAME_FRAG } from '../shaders/frame.glsl.js';

// Additive GPU overlay: glowing border, four corner brackets, hologram fill and scan sweep.
export class FrameRenderer {
  constructor(scene, shared) {
    this.geometry = new THREE.PlaneGeometry(2, 2);
    this.uniforms = {
      uTime: shared.uTime, uAspect: shared.uAspect, uFrameT: shared.uFrameT, uC: shared.uC, uBoxY: shared.uBoxY,
      uFaceIn: { value: 0 }, uFlash: { value: 0 }
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAME_FRAG,
      transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    scene.add(this.mesh);
    this.flash = 0;
  }

  triggerFlash() { this.flash = 1; }

  update(dt, faceInside) {
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.uniforms.uFlash.value = this.flash;
    const f = this.uniforms.uFaceIn;
    f.value += ((faceInside ? 1 : 0) - f.value) * Math.min(1, dt * 8);
  }

  dispose() { this.geometry.dispose(); this.material.dispose(); }
}
