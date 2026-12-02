import * as THREE from 'three';
import { ShaderManager } from './ShaderManager.js';
import { FilterEngine } from '../effects/FilterEngine.js';
import { FrameRenderer } from './FrameRenderer.js';
import { FaceRenderer } from './FaceRenderer.js';

const MASK = { full: 0, frame: 1, faceframe: 2, face: 3 };

export class ThreeEngine {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(1);
    this.renderer.setClearColor(0x000000, 1);
    this.scene = new THREE.Scene();
    // World space: x in [0, aspect], y in [0, 1] pointing up.
    this.camera = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
    this.aspect = 16 / 9;
    this.videoTexture = null;

    this.shared = {
      uTex: { value: null }, uTexel: { value: new THREE.Vector2(1 / 960, 1 / 540) },
      uTime: { value: 0 }, uIntensity: { value: 0.9 }, uAspect: { value: this.aspect },
      uMaskMode: { value: 1 }, uFrameT: { value: 0 },
      uC: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] },
      uFace: { value: new THREE.Vector4(0.5, 0.5, 0.2, 0.25) }, uFaceRoll: { value: 0 }, uFaceOn: { value: 0 },
      uBoxY: { value: new THREE.Vector2(0, 1) }
    };
    this.shaders = new ShaderManager(this.shared);
    this.filters = new FilterEngine(this.scene, this.shaders);
    this.faceRenderer = new FaceRenderer(this.scene);
    this.frameRenderer = new FrameRenderer(this.scene, this.shared);
  }

  setSource(source, isCanvas) {
    if (this.videoTexture) this.videoTexture.dispose();
    this.dynamicTex = isCanvas;
    const t = isCanvas ? new THREE.CanvasTexture(source) : new THREE.VideoTexture(source);
    t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    t.colorSpace = THREE.NoColorSpace;
    this.videoTexture = t;
    this.shared.uTex.value = t;
  }

  setSize(videoW, videoH, scale = 1) {
    this.aspect = videoW / videoH;
    const w = Math.max(160, Math.round(videoW * scale)), h = Math.max(90, Math.round(videoH * scale));
    this.renderer.setSize(w, h, false);
    this.camera.left = 0; this.camera.right = this.aspect; this.camera.top = 1; this.camera.bottom = 0;
    this.camera.updateProjectionMatrix();
    this.shared.uAspect.value = this.aspect;
    this.shared.uTexel.value.set(1 / videoW, 1 / videoH);
  }

  // ctx: { time, intensity, maskMode, frame, face }
  update(dt, ctx) {
    const u = this.shared;
    u.uTime.value = ctx.time;
    u.uIntensity.value = ctx.intensity;
    u.uMaskMode.value = MASK[ctx.maskMode] ?? 1;
    const f = ctx.frame;
    u.uFrameT.value = f.t;
    let minY = 1, maxY = 0;
    for (let i = 0; i < 4; i++) {
      u.uC.value[i].set(f.draw[i].x, f.draw[i].y);
      minY = Math.min(minY, f.draw[i].y); maxY = Math.max(maxY, f.draw[i].y);
    }
    const face = ctx.face;
    u.uFaceOn.value = face ? 1 : 0;
    if (face) {
      u.uFace.value.set(face.center.x, face.center.y, face.radii.x, face.radii.y);
      u.uFaceRoll.value = face.roll;
      if (ctx.maskMode === 'face') { minY = face.center.y - face.radii.y; maxY = face.center.y + face.radii.y; }
    }
    u.uBoxY.value.set(Math.max(0, minY), Math.min(1, Math.max(maxY, minY + 0.01)));

    this.filters.update(dt);
    this.frameRenderer.update(dt, f.faceInside);
    this.faceRenderer.update(ctx.faces || []);
  }

  render() {
    if (this.dynamicTex && this.videoTexture) this.videoTexture.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.filters.dispose(); this.shaders.dispose(); this.frameRenderer.dispose(); this.faceRenderer.dispose();
    if (this.videoTexture) this.videoTexture.dispose();
    this.scene.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
