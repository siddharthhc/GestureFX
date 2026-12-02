import { h } from './dom.js';
import { FilterPanel } from './FilterPanel.js';
import { CalibrationPanel } from './CalibrationPanel.js';
import { SettingsPanel } from './SettingsPanel.js';
import { RecordPanel } from './RecordPanel.js';

export class Dashboard {
  constructor(root, { settings, filters, gestureEngine, handlers }) {
    this.root = root; this.handlers = handlers;

    this.glCanvas = h('canvas', { class: 'layer gl' });
    this.overlayCanvas = h('canvas', { class: 'layer overlay' });
    this.hudFilter = h('div', { class: 'hud-filter' }, '—');
    this.hudGesture = h('div', { class: 'hud-gesture' }, 'Waiting for camera');
    this.hudHint = h('div', { class: 'hud-hint' }, 'Show both hands. Make a frame with thumbs and index fingers.');
    this.toastEl = h('div', { class: 'toast' });
    this.recDot = h('div', { class: 'hud-rec hidden' }, 'REC');
    this.stage = h('div', { class: 'stage' }, this.glCanvas, this.overlayCanvas,
      h('div', { class: 'hud' }, this.hudFilter, this.hudGesture, this.recDot, this.hudHint), this.toastEl);

    const chip = (label) => { const v = h('b', {}, '—'); return { v, el: h('div', { class: 'chip' }, h('span', {}, label), v) }; };
    this.chips = { fps: chip('FPS'), face: chip('Face'), left: chip('Left hand'), right: chip('Right hand'), gesture: chip('Gesture') };

    this.filterPanel = new FilterPanel({
      filters, settings, onSelect: (i) => handlers.selectFilter(i), onPrev: () => handlers.prevFilter(), onNext: () => handlers.nextFilter()
    });
    this.calibration = new CalibrationPanel({ settings, engine: gestureEngine });
    this.settingsPanel = new SettingsPanel({
      settings, onCameraChange: () => handlers.restartCamera(), onProfileChange: (renderOnly) => handlers.applyProfile(renderOnly),
      onDelegateChange: () => handlers.reloadTrackers(), onFullscreen: () => handlers.fullscreen(),
      onResetAll: () => handlers.resetAll(), onResetFrame: () => handlers.resetFrame()
    });

    this.recordPanel = new RecordPanel({ settings, onToggle: () => handlers.toggleRecord() });
    this.sidebar = h('aside', { class: 'sidebar' }, this.filterPanel.el, this.calibration.el, this.settingsPanel.camera, this.recordPanel.el, this.settingsPanel.visual);

    this.splashMsg = h('p', { class: 'splash-msg' }, 'Camera video is processed on this computer only.');
    const cam = settings.data.camera;
    this.srcSel = h('select', {}, h('option', { value: 'phone' }, 'Phone camera (Wi-Fi stream)'), h('option', { value: 'device' }, 'Camera device (webcam or DroidCam / Iriun)'));
    this.srcSel.value = cam.source;
    this.urlInput = h('input', { type: 'text', class: 'url', placeholder: 'http://192.168.1.5:8080/video', value: cam.phoneUrl, spellcheck: 'false' });
    const sync = () => this.urlInput.classList.toggle('hidden', this.srcSel.value !== 'phone');
    this.srcSel.addEventListener('change', sync); sync();
    this.activateBtn = h('button', { class: 'activate', onClick: () => {
      cam.source = this.srcSel.value; cam.phoneUrl = this.urlInput.value.trim(); settings.save();
      this.settingsPanel.phoneBox.querySelector('input').value = cam.phoneUrl;
      handlers.activate();
    } }, 'Start');
    this.splash = h('div', { class: 'splash' },
      h('h1', {}, 'GESTURE', h('em', {}, 'FX')),
      h('p', { class: 'tag' }, 'Control face filters with your bare hands.'),
      h('div', { class: 'src-pick' }, this.srcSel, this.urlInput),
      h('p', { class: 'help' }, 'Phone: install "IP Webcam" (Android), tap Start server, and type the address it shows, for example http://192.168.1.5:8080/video. Phone and laptop must be on the same Wi-Fi.'),
      this.activateBtn, this.splashMsg);

    this.shell = h('div', { class: 'shell hidden' },
      h('header', { class: 'topbar' }, h('div', { class: 'brand' }, 'GESTURE', h('em', {}, 'FX')), h('div', { class: 'chips' }, Object.values(this.chips).map((c) => c.el))),
      h('main', { class: 'workspace' }, h('section', { class: 'stage-wrap' }, this.stage), this.sidebar));

    root.append(this.shell, this.splash);
  }

  setLoading(msg, busy = true) { this.splashMsg.textContent = msg; this.activateBtn.disabled = busy; }
  showApp() { this.splash.classList.add('hidden'); this.shell.classList.remove('hidden'); }
  setAspect(w, h2) { this.stage.style.setProperty('--ar', (w / h2).toFixed(4)); }
  setFullscreenClass(on) { document.body.classList.toggle('fs', on); }
  setRecording(on) { this.recDot.classList.toggle('hidden', !on); this.recordPanel.setActive(on); }
  toggleSidebar() { document.body.classList.toggle('no-side'); }

  toast(msg) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('show'); void this.toastEl.offsetWidth; this.toastEl.classList.add('show');
  }

  setFilter(i, filter) {
    this.hudFilter.textContent = filter.name;
    this.hudFilter.style.setProperty('--accent', filter.accent);
    this.filterPanel.setActive(i);
  }

  update(s) {
    const c = this.chips;
    c.fps.v.textContent = `${s.fps} · ${s.infer.toFixed(0)}ms`;
    c.face.v.textContent = s.faceCount ? `${s.faceCount} tracked${s.faceInside ? ' · in frame' : ''}` : 'none';
    c.face.el.classList.toggle('on', s.faceCount > 0);
    c.left.v.textContent = s.left ? 'tracked' : 'none'; c.left.el.classList.toggle('on', !!s.left);
    c.right.v.textContent = s.right ? 'tracked' : 'none'; c.right.el.classList.toggle('on', !!s.right);
    c.gesture.v.textContent = s.gesture.label; c.gesture.el.classList.toggle('on', s.gesture.status === 'confirming' || s.gesture.status === 'fired');
    this.hudGesture.textContent = s.frameActive ? (s.faceInside ? 'Frame locked on face' : 'Frame active · face outside') : 'No frame';
    this.hudGesture.classList.toggle('ok', s.frameActive && s.faceInside);
    this.hudHint.textContent = s.hint;
    this.calibration.update(s.gesture);
    if (s.recSeconds != null) this.recordPanel.setTime(s.recSeconds);
  }
}
