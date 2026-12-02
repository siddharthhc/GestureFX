export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  let pending;
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled') { if (k === 'value') pending = v; else el[k] = v; }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  if (pending !== undefined) el.value = pending;
  return el;
}

export function panel(title, ...body) {
  return h('section', { class: 'panel' }, h('h2', {}, title), ...body);
}

export function slider({ label, min, max, step, value, fmt = (v) => v, onInput }) {
  const out = h('output', {}, fmt(value));
  const input = h('input', { type: 'range', min, max, step, value, onInput: (e) => { const v = parseFloat(e.target.value); out.textContent = fmt(v); onInput(v); } });
  return h('label', { class: 'row' }, h('span', {}, label), input, out);
}

export function toggle({ label, checked, onChange }) {
  return h('label', { class: 'row toggle' }, h('span', {}, label), h('input', { type: 'checkbox', checked, onChange: (e) => onChange(e.target.checked) }));
}

export function select({ label, options, value, onChange }) {
  const sel = h('select', { onChange: (e) => onChange(e.target.value) },
    options.map(([v, t]) => h('option', { value: v }, t)));
  sel.value = value;
  return h('label', { class: 'row' }, h('span', {}, label), sel);
}
