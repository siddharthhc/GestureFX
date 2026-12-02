import { h, panel, slider, toggle, select } from './dom.js';
import { PROFILES } from '../core/Settings.js';

export class SettingsPanel {
  constructor({ settings, onCameraChange, onProfileChange, onDelegateChange, onFullscreen, onResetAll, onResetFrame }) {
    this.settings = settings;
    this.deviceHolder = h('div', {});
    const s = settings.data;
    const urlInput = h('input', { type: 'text', class: 'url', placeholder: 'http://192.168.1.5:8080/video', value: s.camera.phoneUrl, spellcheck: 'false' });
    const connect = () => { s.camera.phoneUrl = urlInput.value.trim(); settings.save(); onCameraChange(); };
    this.phoneBox = h('div', { class: 'row' }, urlInput, h('button', { onClick: connect }, 'Connect'));
    const toggleBoxes = () => { this.phoneBox.classList.toggle('hidden', s.camera.source !== 'phone'); this.deviceHolder.classList.toggle('hidden', s.camera.source !== 'device'); };
    this.camera = panel('Camera and performance',
      select({ label: 'Source', value: s.camera.source, options: [['phone', 'Phone (Wi-Fi stream)'], ['device', 'Camera device']], onChange: (v) => { s.camera.source = v; settings.save(); toggleBoxes(); onCameraChange(); } }),
      this.phoneBox,
      this.deviceHolder,
      select({ label: 'Quality profile', value: s.perf.profile, options: Object.entries(PROFILES).map(([k, p]) => [k, p.label]), onChange: (v) => { s.perf.profile = v; settings.save(); onProfileChange(); } }),
      slider({ label: 'Render scale', min: 0.4, max: 1, step: 0.05, value: s.perf.renderScale, fmt: (v) => Math.round(v * 100) + '%', onInput: (v) => { s.perf.renderScale = v; settings.save(); onProfileChange(true); } }),
      select({ label: 'Faces tracked', value: String(s.perf.numFaces), options: [['1', '1'], ['2', '2']], onChange: (v) => { s.perf.numFaces = +v; settings.save(); onDelegateChange(); } }),
      select({ label: 'Inference', value: s.perf.delegate, options: [['GPU', 'GPU'], ['CPU', 'CPU']], onChange: (v) => { s.perf.delegate = v; settings.save(); onDelegateChange(); } }));
    this.onCameraChange = onCameraChange;
    toggleBoxes();

    this.visual = panel('Visual effects',
      toggle({ label: 'Hand skeleton', checked: s.showHands, onChange: (v) => { s.showHands = v; settings.save(); } }),
      toggle({ label: 'Face mesh', checked: s.showFaceMesh, onChange: (v) => { s.showFaceMesh = v; settings.save(); } }),
      toggle({ label: 'Particles', checked: s.particles, onChange: (v) => { s.particles = v; settings.save(); } }),
      slider({ label: 'Particle density', min: 0, max: 1, step: 0.05, value: s.particleDensity, fmt: (v) => Math.round(v * 100) + '%', onInput: (v) => { s.particleDensity = v; settings.save(); } }),
      h('div', { class: 'btn-row' },
        h('button', { onClick: onFullscreen }, 'Fullscreen'),
        h('button', { onClick: onResetFrame }, 'Reset frame'),
        h('button', { class: 'ghost', onClick: onResetAll }, 'Reset all')));
  }

  setDevices(devices, current) {
    const sel = h('select', { onChange: (e) => { this.settings.data.camera.deviceId = e.target.value; this.settings.save(); this.onCameraChange(); } },
      h('option', { value: '' }, 'Default camera'),
      devices.map((d, i) => h('option', { value: d.deviceId }, d.label || `Camera ${i + 1}`)));
    sel.value = current || '';
    this.deviceHolder.replaceChildren(h('label', { class: 'row' }, h('span', {}, 'Camera'), sel));
  }
}
