// Deterministic procedural texture generation (canvas-based). No external
// image assets, no copyrighted textures — everything here is generated.

export function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Equirectangular starfield + soft nebula patches, for sampling by a bent
// ray direction in the black hole lensing shader.
export function drawSkyEquirect(w = 1024, h = 512, seed = 7) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const rand = mulberry32(seed);

  g.fillStyle = '#05070d';
  g.fillRect(0, 0, w, h);

  // soft nebula blobs
  const nebColors = ['rgba(70,90,160,0.10)', 'rgba(140,80,150,0.08)', 'rgba(60,140,160,0.07)'];
  for (let i = 0; i < 10; i++) {
    const x = rand() * w, y = rand() * h * 0.85 + h * 0.05;
    const r = 60 + rand() * 180;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, nebColors[i % nebColors.length]);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // stars, denser away from poles to avoid distortion crowding
  for (let i = 0; i < 2600; i++) {
    const x = rand() * w;
    const v = rand();
    const y = v * h;
    const size = rand() < 0.94 ? (rand() * 0.9 + 0.3) : (rand() * 1.6 + 1.2);
    const b = rand();
    g.fillStyle = `rgba(${210 + b * 45},${220 + b * 30},255,${0.5 + b * 0.5})`;
    g.beginPath();
    g.arc(x, y, size, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

// Simple layered blob noise, used for procedural continents / clouds.
function blobField(w, h, rand, count, rMin, rMax) {
  const field = new Float32Array(w * h);
  for (let i = 0; i < count; i++) {
    const cx = rand() * w, cy = rand() * h;
    const r = rMin + rand() * (rMax - rMin);
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(h, Math.ceil(cy + r));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const d = Math.hypot(x - cx, y - cy) / r;
        if (d < 1) field[y * w + x] += (1 - d) * (1 - d);
      }
    }
  }
  return field;
}

export function drawEarthSurfaceEquirect(w = 1024, h = 512, seed = 42) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const rand = mulberry32(seed);

  const land = blobField(w, h, rand, 22, 28, 90);
  const detail = blobField(w, h, rand, 60, 8, 24);

  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const lat = (y / h) * Math.PI; // 0 = north pole, PI = south pole
    const polar = Math.pow(Math.sin(lat), 0.6); // 0 near poles, 1 near equator
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      let l = land[idx] * 0.75 + detail[idx] * 0.35;
      l *= (0.35 + 0.65 * polar); // push land formation toward mid-latitudes
      const isLand = l > 0.55;
      let r, gg, b;
      if (isLand) {
        const elevation = Math.min(1, (l - 0.55) * 2.2);
        r = 90 + elevation * 70;
        gg = 120 + elevation * 60 - (1 - polar) * 20;
        b = 60 + elevation * 30;
        if (polar < 0.25) { r = 225; gg = 232; b = 238; } // polar ice caps
      } else {
        const depth = Math.min(1, (0.55 - l) * 1.4);
        r = 12 + (1 - depth) * 20;
        gg = 40 + (1 - depth) * 45 + polar * 15;
        b = 95 + (1 - depth) * 60 + polar * 25;
      }
      const p = idx * 4;
      img.data[p] = r; img.data[p + 1] = gg; img.data[p + 2] = b; img.data[p + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function drawCloudsEquirect(w = 1024, h = 512, seed = 99) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const rand = mulberry32(seed);
  g.clearRect(0, 0, w, h);

  const field = blobField(w, h, rand, 45, 18, 55);
  const fine = blobField(w, h, rand, 120, 5, 14);
  const img = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = Math.min(1, field[i] * 0.6 + fine[i] * 0.5);
    const a = Math.max(0, (v - 0.42)) * 255 * 1.8;
    const p = i * 4;
    img.data[p] = 255; img.data[p + 1] = 255; img.data[p + 2] = 255;
    img.data[p + 3] = Math.min(255, a);
  }
  g.putImageData(img, 0, 0);
  return c;
}
