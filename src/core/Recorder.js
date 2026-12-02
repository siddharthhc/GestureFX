// Screen recording. Two modes:
//  output : the filtered picture + hand overlay, composited from the two canvases (clean, no UI)
//  window : the whole GESTUREFX window (Electron grants only this window, no picker)
// Video only, no audio. Output is WebM.
export class Recorder {
  constructor() { this.active = false; this.rec = null; this.chunks = []; this.stream = null; this.comp = null; this.cctx = null; this.mode = 'output'; this.startedAt = 0; }

  static mime() {
    for (const m of ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']) if (MediaRecorder.isTypeSupported(m)) return m;
    return '';
  }

  get seconds() { return this.active ? (performance.now() - this.startedAt) / 1000 : 0; }

  async start(mode, w, h, fps = 30) {
    if (this.active) return;
    this.mode = mode;
    if (mode === 'window') {
      this.stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: fps }, audio: false });
    } else {
      this.comp = document.createElement('canvas'); this.comp.width = w; this.comp.height = h;
      this.cctx = this.comp.getContext('2d');
      this.stream = this.comp.captureStream(fps);
    }
    const mimeType = Recorder.mime();
    this.rec = new MediaRecorder(this.stream, mimeType ? { mimeType, videoBitsPerSecond: 8_000_000 } : {});
    this.chunks = [];
    this.rec.ondataavailable = (e) => { if (e.data && e.data.size) this.chunks.push(e.data); };
    this.rec.start(1000);
    this.active = true; this.startedAt = performance.now();
  }

  // call right after the WebGL render + overlay draw, in the same frame
  tick(glCanvas, overlayCanvas) {
    if (!this.active || this.mode !== 'output') return;
    this.cctx.drawImage(glCanvas, 0, 0, this.comp.width, this.comp.height);
    this.cctx.drawImage(overlayCanvas, 0, 0, this.comp.width, this.comp.height);
  }

  stop() {
    return new Promise((resolve) => {
      if (!this.rec || this.rec.state === 'inactive') { this._cleanup(); return resolve(null); }
      this.rec.onstop = () => { const blob = new Blob(this.chunks, { type: 'video/webm' }); this._cleanup(); resolve({ blob, ext: 'webm' }); };
      this.rec.stop();
    });
  }

  cancel() { try { if (this.rec && this.rec.state !== 'inactive') this.rec.stop(); } catch { /* ignore */ } this._cleanup(); }

  _cleanup() {
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    this.stream = null; this.rec = null; this.chunks = []; this.comp = null; this.cctx = null; this.active = false;
  }
}
