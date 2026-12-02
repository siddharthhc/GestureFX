// Two sources:
//  device : a camera device (this also covers phones used through DroidCam / Iriun / Camo virtual webcams)
//  phone  : MJPEG stream over the local network (Android "IP Webcam", DroidCam HTTP, etc.), relayed by Electron
// In phone mode the laptop camera is never opened (getUserMedia is never called).
export class CameraManager {
  constructor() {
    this.video = document.createElement('video');
    this.video.playsInline = true; this.video.muted = true;
    this.stream = null; this.mode = 'device';
    this.img = null; this.canvas = null; this.cctx = null; this.raf = 0; this.frameId = 0; this.seenId = -1; this.lastDraw = 0; this.lastT = -1;
    this.onLost = null;
  }

  get source() { return this.mode === 'phone' ? this.canvas : this.video; }
  get ready() { return this.mode === 'phone' ? this.frameId > 0 : this.video.readyState >= 2; }
  get active() { return this.mode === 'phone' ? !!this.img : !!this.stream; }

  hasNewFrame() {
    if (this.mode === 'phone') { if (this.frameId !== this.seenId) { this.seenId = this.frameId; return true; } return false; }
    if (this.video.currentTime !== this.lastT) { this.lastT = this.video.currentTime; return true; }
    return false;
  }

  async listDevices() {
    const all = await navigator.mediaDevices.enumerateDevices();
    return all.filter((d) => d.kind === 'videoinput');
  }

  async start({ deviceId = '', width = 960, height = 540, fps = 30 } = {}) {
    this.stop(); this.mode = 'device';
    const base = { width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: fps } };
    const attempts = deviceId ? [{ ...base, deviceId: { exact: deviceId } }, { ...base, facingMode: 'user' }] : [{ ...base, facingMode: 'user' }, base];
    let lastErr;
    for (const video of attempts) {
      try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video }); break; } catch (e) { lastErr = e; }
    }
    if (!this.stream) throw lastErr || new Error('Could not open camera');
    this.video.srcObject = this.stream;
    await new Promise((res) => { if (this.video.readyState >= 1) return res(); this.video.onloadedmetadata = () => res(); });
    await this.video.play();
    return { width: this.video.videoWidth, height: this.video.videoHeight };
  }

  async startPhone({ url, fps = 30 }) {
    this.stop(); this.mode = 'phone';
    if (!window.gfx) throw new Error('Phone stream needs the desktop app');
    if (!url) throw new Error('Enter the phone stream address first');
    await window.gfx.setPhoneUrl(url);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    this.img = img;
    let failed = null;
    img.onerror = () => { failed = new Error('Phone stream not reachable. Check the address, Wi-Fi and that the phone app is streaming.'); if (this.frameId > 0 && this.onLost) this.onLost(); };
    img.src = 'app://gesturefx/__phone?t=' + Date.now();
    const t0 = performance.now();
    while (!img.naturalWidth) {
      if (failed) { this.stop(); throw failed; }
      if (performance.now() - t0 > 10000) { this.stop(); throw new Error('Phone stream timed out. Check the address and Wi-Fi.'); }
      await new Promise((r) => setTimeout(r, 100));
    }
    this.canvas = document.createElement('canvas');
    this.canvas.width = img.naturalWidth; this.canvas.height = img.naturalHeight;
    this.cctx = this.canvas.getContext('2d');
    this.frameId = 0; this.seenId = -1; this.lastDraw = 0;
    const gap = 1000 / fps * 0.9;
    const pump = (t) => {
      if (!this.img) return;
      this.raf = requestAnimationFrame(pump);
      if (t - this.lastDraw < gap || !img.naturalWidth) return;
      if (this.canvas.width !== img.naturalWidth || this.canvas.height !== img.naturalHeight) { this.canvas.width = img.naturalWidth; this.canvas.height = img.naturalHeight; }
      this.cctx.drawImage(img, 0, 0);
      this.frameId++; this.lastDraw = t;
    };
    this.raf = requestAnimationFrame(pump);
    while (this.frameId < 1) await new Promise((r) => setTimeout(r, 30));
    return { width: this.canvas.width, height: this.canvas.height };
  }

  stop() {
    cancelAnimationFrame(this.raf);
    if (this.img) { this.img.onerror = null; this.img.src = ''; this.img = null; }
    this.canvas = null; this.cctx = null; this.frameId = 0; this.seenId = -1;
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.pause(); this.video.srcObject = null; this.lastT = -1;
  }
}
