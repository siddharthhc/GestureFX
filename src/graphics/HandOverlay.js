import { HandTracker } from '../core/HandTracker.js';

const TIPS = [4, 8, 12, 16, 20];

// 2D canvas overlay: hand skeletons, fingertip contact links, particles and gesture pulses.
export class HandOverlay {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.pulses = [];
    this.accent = '#18e4ff';
  }

  resize(w, h) { this.canvas.width = w; this.canvas.height = h; }

  emit(x, y, n, color, speed = 0.12) {
    for (let i = 0; i < n && this.particles.length < 260; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random());
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 0.03, life: 0, max: 0.5 + Math.random() * 0.8, color, size: 1.5 + Math.random() * 2.5 });
    }
  }

  pulse(x, y, color) { this.pulses.push({ x, y, t: 0, color }); this.emit(x, y, 40, color, 0.3); }

  clear() { this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); this.particles.length = 0; this.pulses.length = 0; }

  draw(dt, S) {
    const { ctx, canvas } = this;
    const W = canvas.width, H = canvas.height, k = W / 1280;
    const X = (x) => (x / S.aspect) * W, Y = (y) => (1 - y) * H;
    ctx.clearRect(0, 0, W, H);

    if (S.settings.showHands) {
      for (const name of ['Left', 'Right']) {
        const hand = S.hands[name];
        if (!hand) continue;
        const lm = hand.lm;
        ctx.globalAlpha = hand.miss ? 0.35 : 0.85;
        ctx.strokeStyle = name === 'Left' ? '#18e4ff' : '#a35bff';
        ctx.lineWidth = 2 * k;
        ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 8 * k;
        ctx.beginPath();
        for (const c of HandTracker.CONNECTIONS) { ctx.moveTo(X(lm[c.start].x), Y(lm[c.start].y)); ctx.lineTo(X(lm[c.end].x), Y(lm[c.end].y)); }
        ctx.stroke();
        ctx.shadowBlur = 0; ctx.fillStyle = '#fff';
        for (let i = 0; i < 21; i++) { ctx.beginPath(); ctx.arc(X(lm[i].x), Y(lm[i].y), (TIPS.includes(i) ? 4.5 : 2.2) * k, 0, 6.283); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }

    // fingertip contact links
    for (const m of S.gesture.measures || []) {
      if (m.d > m.thr * 3) continue;
      const hot = m.touching, prog = S.gesture.progress || 0;
      ctx.strokeStyle = hot ? `rgba(57,255,136,${0.5 + 0.5 * prog})` : 'rgba(24,228,255,0.45)';
      ctx.lineWidth = (hot ? 3 : 1.5) * k;
      ctx.setLineDash(hot ? [] : [6 * k, 6 * k]);
      ctx.beginPath(); ctx.moveTo(X(m.a.x), Y(m.a.y)); ctx.lineTo(X(m.b.x), Y(m.b.y)); ctx.stroke();
      ctx.setLineDash([]);
      if (hot) {
        ctx.strokeStyle = '#39ff88';
        ctx.beginPath(); ctx.arc(X((m.a.x + m.b.x) / 2), Y((m.a.y + m.b.y) / 2), (10 + 14 * (1 - prog)) * k, 0, 6.283); ctx.stroke();
      }
    }

    // particles
    const s = S.settings;
    if (s.particles && S.frame.active && Math.random() < s.particleDensity * 0.7) {
      const c = S.frame.draw[(Math.random() * 4) | 0];
      this.emit(c.x, c.y, 1 + ((s.particleDensity * 3) | 0), S.frame.faceInside ? '#39ff88' : '#18e4ff', 0.05);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.max) { this.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.98; p.vy *= 0.98;
      ctx.globalAlpha = 1 - p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.fillRect(X(p.x), Y(p.y), p.size * k, p.size * k);
    }
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.t += dt;
      if (p.t > 0.7) { this.pulses.splice(i, 1); continue; }
      ctx.globalAlpha = 1 - p.t / 0.7; ctx.strokeStyle = p.color; ctx.lineWidth = 3 * k;
      ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), (10 + p.t * 160) * k, 0, 6.283); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
}
