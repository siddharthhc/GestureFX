import { h, panel, select } from './dom.js';

export class RecordPanel {
  constructor({ settings, onToggle }) {
    this.btn = h('button', { class: 'rec-btn', onClick: onToggle }, 'Start recording');
    this.status = h('p', { class: 'calib-status' }, 'Saved to your Videos/GestureFX folder as WebM. No audio.');
    this.el = panel('Screen recording',
      select({ label: 'Record', value: settings.data.recordMode, options: [['output', 'Filtered picture only'], ['window', 'Whole app window']], onChange: (v) => { settings.data.recordMode = v; settings.save(); } }),
      this.btn, this.status);
  }
  setActive(on) { this.btn.textContent = on ? 'Stop and save' : 'Start recording'; this.btn.classList.toggle('on', on); }
  setTime(sec) { this.status.textContent = `Recording ${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`; }
  setMessage(msg) { this.status.textContent = msg; }
}
