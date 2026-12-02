import { h, panel, slider, toggle } from './dom.js';
import { FINGERS } from '../core/Settings.js';
import { comboLabel } from '../core/GestureEngine.js';

const NAMES = Object.keys(FINGERS);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export class CalibrationPanel {
  constructor({ settings, engine }) {
    this.settings = settings; this.engine = engine;
    this.body = h('div', { class: 'calib' });
    this.el = panel('Gesture calibration', this.body);
    this.bars = new Map();
    this.render();
  }

  render() {
    const g = this.settings.data.gesture, st = this.settings;
    this.bars.clear();
    const list = g.combos.map((c) => {
      const bar = h('div', { class: 'bar' }, h('b', {}), h('u', {}));
      this.bars.set(c.id, bar);
      return h('div', { class: 'combo' },
        h('label', { class: 'toggle-inline' }, h('input', { type: 'checkbox', checked: c.enabled, onChange: (e) => { c.enabled = e.target.checked; st.save(); } }), h('span', {}, comboLabel(c))),
        bar,
        h('div', { class: 'btn-row small' },
          h('button', { onClick: () => this.engine.startCalibration(c.id, 'contact') }, c.contact != null ? `Touch ${c.contact.toFixed(2)}` : 'Record touch'),
          h('button', { onClick: () => this.engine.startCalibration(c.id, 'apart') }, c.apart != null ? `Apart ${c.apart.toFixed(2)}` : 'Record apart'),
          h('button', { class: 'ghost', title: 'Remove', onClick: () => { g.combos = g.combos.filter((x) => x.id !== c.id); st.save(); this.render(); } }, 'Remove')));
    });

    const selA = h('select', {}, NAMES.map((n) => h('option', { value: n }, 'L ' + cap(n))));
    const selB = h('select', {}, NAMES.map((n) => h('option', { value: n }, 'R ' + cap(n))));
    const add = h('div', { class: 'row add' }, selA, selB, h('button', { onClick: () => {
      const id = `${selA.value}-${selB.value}`;
      if (!g.combos.some((c) => c.id === id)) { g.combos.push({ id, a: selA.value, b: selB.value, enabled: true, contact: null, apart: null }); st.save(); this.render(); }
    } }, 'Add'));

    this.status = h('p', { class: 'calib-status' }, 'Tick the finger pairs that switch filters, then record each pair once.');
    this.progress = h('div', { class: 'calib-progress' }, h('i', {}));

    this.body.replaceChildren(
      this.status, this.progress, ...list, add,
      slider({ label: 'Sensitivity', min: 0, max: 1, step: 0.01, value: g.sensitivity, fmt: (v) => Math.round(v * 100) + '%', onInput: (v) => { g.sensitivity = v; st.save(); } }),
      slider({ label: 'Cooldown', min: 200, max: 3000, step: 50, value: g.cooldownMs, fmt: (v) => v + ' ms', onInput: (v) => { g.cooldownMs = v; st.save(); } }),
      slider({ label: 'Hold to confirm', min: 0, max: 600, step: 10, value: g.confirmMs, fmt: (v) => v + ' ms', onInput: (v) => { g.confirmMs = v; st.save(); } }),
      toggle({ label: 'Require face inside frame', checked: g.requireFace, onChange: (v) => { g.requireFace = v; st.save(); } }),
      h('button', { class: 'ghost wide', onClick: () => { st.resetCalibration(); this.render(); } }, 'Clear calibration'));
  }

  // called ~10x per second with the gesture engine result
  update(res) {
    const c = this.engine.calib;
    this.progress.firstChild.style.width = (c.active ? c.progress * 100 : 0) + '%';
    if (c.message) this.status.textContent = c.message;
    if (c.message && !c.active && c._shown !== c.message) { c._shown = c.message; this.render(); }
    const SCALE = 1.5;
    for (const m of res.measures || []) {
      const bar = this.bars.get(m.id);
      if (!bar) continue;
      bar.firstChild.style.width = Math.min(100, (m.d / SCALE) * 100) + '%';
      bar.lastChild.style.left = Math.min(100, (m.thr / SCALE) * 100) + '%';
      bar.classList.toggle('hot', !!m.touching);
    }
  }
}
