import './styles/main.css';
import { Settings, PROFILES } from './core/Settings.js';
import { CameraManager } from './core/CameraManager.js';
import { HandTracker } from './core/HandTracker.js';
import { FaceTracker } from './core/FaceTracker.js';
import { Recorder } from './core/Recorder.js';
import { GestureEngine } from './core/GestureEngine.js';
import { FrameController } from './core/FrameController.js';
import { ThreeEngine } from './graphics/ThreeEngine.js';
import { HandOverlay } from './graphics/HandOverlay.js';
import { FILTER_LIST } from './effects/FilterEngine.js';
import { Dashboard } from './ui/Dashboard.js';

const asset = (p) => new URL(p, location.href).href;
const WASM = asset('./wasm');
const HAND_MODEL = asset('./models/hand_landmarker.task');
const FACE_MODEL = asset('./models/face_landmarker.task');
const MESH_FILTERS = new Set(['wireframe', 'holographic']);

class App {
  constructor() {
    this.settings = new Settings();
    this.camera = new CameraManager();
    this.handTracker = new HandTracker();
    this.faceTracker = new FaceTracker();
    this.gestures = new GestureEngine(this.settings);
    this.recorder = new Recorder();
    this.frame = new FrameController();
    this.gfx = null; this.overlay = null;
    this.hands = { Left: null, Right: null }; this.faces = [];
    this.aspect = 16 / 9; this.vw = 960; this.vh = 540;
    this.raf = 0; this.running = false; this.last = 0; this.lastVT = -1; this.frameNo = 0;
    this.fpsCount = 0; this.fpsT = 0; this.fps = 0; this.infer = 0; this.statusT = 0; this.hint = '';
    // Bilateral thumb-index pinch: independent of the face-frame gesture.
    this.pinchStart = null; this.pinchLatched = false; this.pinchReleaseSince = null; this.pinchCooldownUntil = 0;
    this.disposed = false;

    this.dash = new Dashboard(document.getElementById('app'), {
      settings: this.settings, filters: FILTER_LIST, gestureEngine: this.gestures,
      handlers: {
        activate: () => this.activate(),
        selectFilter: (i) => this.gfx && this.gfx.filters.set(i, this.settings.data.transitionMs),
        nextFilter: () => this.nextFilter('manual'), prevFilter: () => this.gfx && this.gfx.filters.prev(this.settings.data.transitionMs),
        restartCamera: () => this.startCamera(), applyProfile: (renderOnly) => (renderOnly ? this.applySize() : this.startCamera()),
        reloadTrackers: () => this.loadTrackers(), fullscreen: () => this.toggleFullscreen(),
        toggleRecord: () => this.toggleRecord(), resetAll: () => this.resetAll(), resetFrame: () => { this.frame.reset(); this.handTracker.reset(); this.faceTracker.reset(); }
      }
    });
    this.dash.setFilter(this.settings.data.filterIndex, FILTER_LIST[this.settings.data.filterIndex] || FILTER_LIST[0]);

    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('beforeunload', () => this.dispose());
    if (window.gfx) window.gfx.onFullscreenChange((on) => this.dash.setFullscreenClass(on));
  }

  async activate() {
    const d = this.dash;
    try {
      d.setLoading('Starting renderer…');
      if (!this.gfx) {
        this.gfx = new ThreeEngine(d.glCanvas);
        this.overlay = new HandOverlay(d.overlayCanvas);
        this.gfx.filters.onChange = (i, f) => this.onFilterChanged(i, f);
        this.gfx.filters.set(this.settings.data.filterIndex, 0);
        this.onFilterChanged(this.gfx.filters.index, this.gfx.filters.current);
      }
      d.setLoading('Waiting for camera permission…');
      await this.startCamera();
      d.setLoading('Loading hand and face models…');
      await this.loadTrackers();
      d.showApp();
      this.running = true; this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    } catch (e) {
      console.error(e);
      d.setLoading(`Could not start: ${e.message || e}. Check camera access and that models exist in public/models, then try again.`, false);
    }
  }

  async startCamera() {
    const s = this.settings.data, p = PROFILES[s.perf.profile];
    const phone = s.camera.source === 'phone';
    // Phone mode never touches the laptop camera.
    const dims = phone
      ? await this.camera.startPhone({ url: s.camera.phoneUrl, fps: p.fps })
      : await this.camera.start({ deviceId: s.camera.deviceId, width: p.w, height: p.h, fps: p.fps });
    this.camera.onLost = () => this.dash.toast('Phone stream lost. Press Connect to retry.');
    this.vw = dims.width; this.vh = dims.height; this.aspect = dims.width / dims.height;
    this.gfx.setSource(this.camera.source, phone);
    this.applySize();
    this.hands = { Left: null, Right: null }; this.faces = []; this.frame.reset(); this.lastVT = -1;
    if (!phone) { try { this.dash.settingsPanel.setDevices(await this.camera.listDevices(), s.camera.deviceId); } catch { /* ignore */ } }
  }

  applySize() {
    this.gfx.setSize(this.vw, this.vh, this.settings.data.perf.renderScale);
    this.overlay.resize(this.vw, this.vh);
    this.dash.setAspect(this.vw, this.vh);
  }

  async loadTrackers() {
    const s = this.settings.data.perf;
    this.running && (this.paused = true);
    this.handTracker.dispose(); this.faceTracker.dispose();
    await Promise.all([
      this.handTracker.init({ wasmUrl: WASM, modelUrl: HAND_MODEL, delegate: s.delegate }),
      this.faceTracker.init({ wasmUrl: WASM, modelUrl: FACE_MODEL, delegate: s.delegate, numFaces: s.numFaces })
    ]);
    this.handTracker.reset(); this.faceTracker.reset(); this.faces = [];
    this.paused = false;
  }

  detectBilateralPinch(now) {
    const L = this.hands.Left, R = this.hands.Right;
    if (!L || !R) {
      this.pinchStart = null;
      if (this.pinchLatched) {
        this.pinchReleaseSince ??= now;
        if (now - this.pinchReleaseSince > 160) { this.pinchLatched = false; this.pinchReleaseSince = null; }
      }
      return false;
    }
    const pinchRatio = (hand) => {
      const thumb = hand.lm[4], index = hand.lm[8], wrist = hand.lm[0], middleMcp = hand.lm[9];
      const scale = Math.hypot(wrist.x - middleMcp.x, wrist.y - middleMcp.y) || 0.001;
      return Math.hypot(thumb.x - index.x, thumb.y - index.y) / scale;
    };
    // Each hand must independently pinch its own thumb and index finger.
    const pinching = pinchRatio(L) < 0.38 && pinchRatio(R) < 0.38;
    if (this.pinchLatched) {
      if (!pinching) {
        this.pinchReleaseSince ??= now;
        if (now - this.pinchReleaseSince > 160) { this.pinchLatched = false; this.pinchReleaseSince = null; }
      } else this.pinchReleaseSince = null;
      return false;
    }
    if (now < this.pinchCooldownUntil) { this.pinchStart = null; return false; }
    if (!pinching) { this.pinchStart = null; return false; }
    this.pinchStart ??= now;
    if (now - this.pinchStart >= 130) {
      this.pinchLatched = true;
      this.pinchStart = null;
      this.pinchCooldownUntil = now + 700;
      return true;
    }
    return false;
  }

  onFilterChanged(i, f) {
    this.settings.data.filterIndex = i; this.settings.save();
    this.dash.setFilter(i, f);
    this.gfx.faceRenderer.setColor(f.accent);
    this.overlay.accent = f.accent;
  }

  nextFilter(source) {
    if (!this.gfx) return;
    this.gfx.filters.next(this.settings.data.transitionMs);
    this.gfx.frameRenderer.triggerFlash();
    this.dash.toast(this.gfx.filters.current.name);
    return source;
  }

  loop = (now) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    const v = this.camera.source;
    if (this.paused || !v || !this.camera.ready) return;
    const S = this.settings.data;

    if (this.camera.hasNewFrame()) {
      const t0 = performance.now();
      this.hands = this.handTracker.detect(v, now, this.aspect);
      const faceEvery = PROFILES[S.perf.profile].faceEvery;
      if (this.frameNo++ % faceEvery === 0) this.faces = this.faceTracker.detect(v, now, this.aspect);
      this.infer += (performance.now() - t0 - this.infer) * 0.1;
    }

    const frame = this.frame.update(this.hands, this.faces, dt);
    const g = this.gestures.update(this.hands, now);

    const pinchFired = this.detectBilateralPinch(now);
    if (pinchFired) {
      // Pinch filter switching is intentionally independent of the face-frame requirement.
      this.nextFilter('pinch');
      this.dash.toast('Both hands pinched — filter changed');
    } else if (g.fired) {
      const ok = frame.active && (!S.gesture.requireFace || frame.faceInside);
      if (ok) {
        this.nextFilter('gesture');
        if (g.point) this.overlay.pulse(g.point.x, g.point.y, '#39ff88');
      } else {
        this.dash.toast(frame.active ? 'Gesture ignored: face outside frame' : 'Gesture ignored: make the frame first');
      }
    }

    const target = this.faces[frame.faceIndex >= 0 ? frame.faceIndex : 0];
    const face = target && target.miss <= 2 ? target : null;
    this.gfx.faceRenderer.setVisible(S.showFaceMesh && (MESH_FILTERS.has(this.gfx.filters.current.id) || frame.active));
    this.gfx.update(dt, { time: now / 1000, intensity: S.intensity, maskMode: S.maskMode, frame, face, faces: this.faces });
    this.gfx.render();
    this.overlay.draw(dt, { hands: this.hands, aspect: this.aspect, gesture: g, frame, settings: S });
    this.recorder.tick(this.gfx.renderer.domElement, this.overlay.canvas);

    this.fpsCount++;
    if (now - this.fpsT > 500) { this.fps = Math.round((this.fpsCount * 1000) / (now - this.fpsT)); this.fpsCount = 0; this.fpsT = now; }
    if (now - this.statusT > 100) {
      this.statusT = now;
      const both = !!(this.hands.Left && this.hands.Right);
      this.hint = !both ? 'Show both hands. Pinch thumb and index finger on each hand to change filter.'
        : 'Pinch thumb and index finger together on both hands to change filter. Frame gesture still works too.';
      this.dash.update({ fps: this.fps, infer: this.infer, faceCount: this.faces.length, faceInside: frame.faceInside, left: !!this.hands.Left, right: !!this.hands.Right, gesture: g, frameActive: frame.active, hint: this.hint, recSeconds: this.recorder.active ? this.recorder.seconds : null });
    }
  };

  onKey(e) {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName) && e.key !== 'Escape') return;
    const f = this.gfx && this.gfx.filters, ms = this.settings.data.transitionMs;
    if (!f) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowright' || k === 'n') f.next(ms);
    else if (k === 'arrowleft' || k === 'p') f.prev(ms);
    else if (/^[1-9]$/.test(k)) f.set(+k - 1, ms);
    else if (k === '0') f.set(9, ms);
    else if (k === '-') f.set(10, ms);
    else if (k === '=') f.set(11, ms);
    else if (k === 'f') this.toggleFullscreen();
    else if (k === 'h') this.dash.toggleSidebar();
    else if (k === 'r') this.toggleRecord();
  }

  async toggleRecord() {
    if (!this.gfx) return;
    const r = this.recorder, d = this.dash;
    if (!r.active) {
      try {
        const c = this.gfx.renderer.domElement;
        await r.start(this.settings.data.recordMode, c.width, c.height, 30);
        d.setRecording(true); d.toast('Recording');
      } catch (e) { d.toast('Recording failed: ' + (e.message || e)); }
      return;
    }
    d.setRecording(false);
    const out = await r.stop();
    if (!out) { d.recordPanel.setMessage('Nothing recorded.'); return; }
    const path = window.gfx ? await window.gfx.saveRecording(await out.blob.arrayBuffer(), out.ext) : null;
    d.recordPanel.setMessage(path ? `Saved: ${path}` : 'Could not save the recording.');
    d.toast(path ? 'Recording saved' : 'Save failed');
  }

  async toggleFullscreen() {
    if (window.gfx) { this.dash.setFullscreenClass(await window.gfx.toggleFullscreen()); return; }
    if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen();
  }

  resetAll() {
    this.settings.reset();
    this.frame.reset();
    location.reload();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.recorder.cancel();
    this.camera.stop();
    this.handTracker.dispose(); this.faceTracker.dispose();
    this.gfx && this.gfx.dispose();
  }
}

new App();
