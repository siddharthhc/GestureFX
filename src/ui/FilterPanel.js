import { h, panel, slider, select } from './dom.js';

export class FilterPanel {
  constructor({ filters, settings, onSelect, onPrev, onNext }) {
    this.filters = filters; this.settings = settings;
    this.buttons = filters.map((f, i) => h('button', { class: 'filter-btn', style: `--accent:${f.accent}`, onClick: () => onSelect(i) },
      h('i', {}), h('span', {}, f.name)));
    const s = settings.data;
    this.el = panel('Filters',
      h('div', { class: 'filter-grid' }, this.buttons),
      h('div', { class: 'btn-row' }, h('button', { onClick: onPrev }, 'Previous'), h('button', { onClick: onNext }, 'Next')),
      slider({ label: 'Intensity', min: 0, max: 1, step: 0.01, value: s.intensity, fmt: (v) => Math.round(v * 100) + '%', onInput: (v) => { s.intensity = v; settings.save(); } }),
      slider({ label: 'Transition', min: 0, max: 2000, step: 50, value: s.transitionMs, fmt: (v) => v + ' ms', onInput: (v) => { s.transitionMs = v; settings.save(); } }),
      select({ label: 'Apply to', value: s.maskMode, options: [['frame', 'Inside frame'], ['faceframe', 'Face inside frame'], ['face', 'Face only'], ['full', 'Whole picture']], onChange: (v) => { s.maskMode = v; settings.save(); } }));
  }
  setActive(i) { this.buttons.forEach((b, k) => b.classList.toggle('active', k === i)); }
}
