// Scrolling strip chart drawn on a 2D canvas. Plots the computed signal
// intensity (0..1) over a sliding time window. No fake data ever enters here.

export class StripChart {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.data = []; // [t, intensity, detected]
    this.window = 3; // seconds shown
  }

  setWindow(seconds) {
    this.window = Math.min(8, Math.max(0.8, seconds));
  }

  push(t, intensity, detected) {
    this.data.push([t, intensity, detected]);
    const cut = t - this.window * 1.05;
    while (this.data.length && this.data[0][0] < cut) this.data.shift();
  }

  clear() { this.data = []; }

  draw(now) {
    const c = this.canvas;
    const dpr = Math.min(window.devicePixelRatio, 2);
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    if (c.width !== w * dpr || c.height !== h * dpr) { c.width = w * dpr; c.height = h * dpr; }
    const g = this.ctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    const padL = 34, padR = 10, padT = 8, padB = 18;
    const pw = w - padL - padR, ph = h - padT - padB;
    const t0 = now - this.window;

    // grid
    g.strokeStyle = 'rgba(140,180,255,0.10)';
    g.fillStyle = 'rgba(107,122,144,0.9)';
    g.font = '9px Consolas, monospace';
    g.lineWidth = 1;
    for (const frac of [0, 0.5, 1]) {
      const y = padT + ph * (1 - frac) + 0.5;
      g.beginPath(); g.moveTo(padL, y); g.lineTo(w - padR, y); g.stroke();
      g.textAlign = 'right';
      g.fillText(frac.toFixed(1), padL - 5, y + 3);
    }
    const step = niceStep(this.window / 5);
    for (let tt = Math.ceil(t0 / step) * step; tt <= now + 1e-9; tt += step) {
      const x = padL + ((tt - t0) / this.window) * pw + 0.5;
      g.beginPath(); g.moveTo(x, padT); g.lineTo(x, padT + ph); g.stroke();
      g.textAlign = 'center';
      g.fillText(tt.toFixed(step < 1 ? 1 : 0) + 's', x, h - 5);
    }

    if (this.data.length < 2) return;

    // detection band markers along the baseline
    g.fillStyle = 'rgba(255,210,127,0.55)';
    for (const [t, , det] of this.data) {
      if (!det) continue;
      const x = padL + ((t - t0) / this.window) * pw;
      if (x < padL) continue;
      g.fillRect(x, padT + ph - 2, 1.5, 2);
    }

    // trace
    g.beginPath();
    let started = false;
    for (const [t, v] of this.data) {
      const x = padL + ((t - t0) / this.window) * pw;
      const y = padT + ph * (1 - Math.max(0, Math.min(1, v)));
      if (x < padL - 2) continue;
      if (!started) { g.moveTo(x, y); started = true; } else g.lineTo(x, y);
    }
    g.strokeStyle = 'rgba(220,165,74,0.95)';
    g.lineWidth = 1.6;
    g.stroke();

    // soft fill under the trace
    if (started) {
      g.lineTo(padL + pw, padT + ph);
      g.lineTo(padL, padT + ph);
      g.closePath();
      g.fillStyle = 'rgba(220,165,74,0.07)';
      g.fill();
    }
  }
}

function niceStep(raw) {
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * pow;
}
