/* Magnet demo: an anisotropic XY spin model, E = -sum cos(ti - tj) - K sum cos^2(ti),
   simulated live with the Metropolis method on a 16 x 10 grid. Up and down are the easy axis.
   The drawing eases each arrow toward its simulated direction, so the picture stays calm.
   The magnetization curves were computed offline from the same model and grid
   (build/mc/xy2.c, 10,000 sweeps per temperature). The reverse-field push uses
   h = 0.8 for 60 sweeps; offline at T = 0.4 it flipped K = 0 every time, K = 0.25
   most of the time, and K = 0.5 or 1 almost never. */

import { watch } from './figures.js';

const root = document.querySelector('.spins');

const KS = [0, 0.25, 0.5, 1.0], TC = [1.2, 1.2, 1.28, 1.4];
// average size of the magnetization at T = 0.04, 0.08, ... 2.4, for each K
const CURVES = [[0.991,0.981,0.972,0.962,0.953,0.942,0.932,0.922,0.911,0.902,0.89,0.881,0.869,0.858,0.841,0.835,0.82,0.807,0.795,0.767,0.765,0.731,0.708,0.693,0.662,0.609,0.579,0.526,0.503,0.417,0.395,0.334,0.322,0.283,0.257,0.244,0.222,0.214,0.199,0.192,0.181,0.172,0.173,0.165,0.162,0.157,0.154,0.151,0.152,0.143,0.141,0.139,0.133,0.13,0.131,0.129,0.128,0.124,0.125,0.122],[0.994,0.988,0.981,0.975,0.968,0.961,0.954,0.947,0.94,0.931,0.924,0.916,0.907,0.899,0.891,0.881,0.872,0.86,0.848,0.838,0.825,0.811,0.791,0.776,0.755,0.732,0.683,0.649,0.603,0.516,0.438,0.408,0.348,0.273,0.28,0.25,0.233,0.223,0.206,0.202,0.188,0.179,0.178,0.162,0.16,0.154,0.154,0.146,0.144,0.147,0.139,0.14,0.133,0.133,0.132,0.13,0.126,0.128,0.124,0.124],[0.995,0.99,0.985,0.979,0.974,0.969,0.963,0.957,0.951,0.945,0.939,0.931,0.925,0.918,0.911,0.903,0.895,0.887,0.878,0.869,0.858,0.847,0.835,0.82,0.805,0.788,0.765,0.736,0.706,0.632,0.613,0.504,0.492,0.346,0.327,0.293,0.243,0.259,0.228,0.216,0.197,0.194,0.172,0.173,0.167,0.168,0.156,0.145,0.151,0.145,0.143,0.137,0.135,0.134,0.131,0.13,0.127,0.123,0.123,0.12],[0.996,0.992,0.988,0.984,0.98,0.976,0.972,0.967,0.963,0.959,0.954,0.949,0.944,0.939,0.933,0.927,0.921,0.915,0.909,0.902,0.895,0.887,0.879,0.869,0.86,0.847,0.835,0.822,0.806,0.782,0.752,0.736,0.668,0.624,0.456,0.427,0.381,0.319,0.275,0.254,0.224,0.213,0.217,0.182,0.183,0.16,0.168,0.159,0.154,0.157,0.149,0.142,0.137,0.137,0.13,0.136,0.127,0.125,0.127,0.124]];

// colors for where a moment points: up, sideways, down (a diverging scale with a neutral middle)
const UP = [255, 197, 58], SIDE = [239, 230, 234], DOWN = [124, 196, 255];
const tint = c => { const [a, b, t] = c >= 0 ? [SIDE, UP, c] : [SIDE, DOWN, -c]; return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`; };
const INK = '#21070f';
const RATE = 20, FIELD = 0.8, PUSH = 60, SETTLE = 40;   // sweeps per second; field strength; sweeps with the field on, then off

function init() {
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const tIn = root.querySelector('#temp'), tOut = root.querySelector('#temp-value'), say = root.querySelector('.readout');
  const svg = root.querySelector('#mt'), dial = root.querySelector('#compass'), push = root.querySelector('#push');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const W = 16, H = 10, N = W * H, th = new Float32Array(N), shown = new Float32Array(N);
  let T = tIn.value / 50, k = 2, K = KS[k], w = 0, h = 0, field = 0, pushing = 0, result = '', before = 1;
  const NB = Array.from({ length: N }, (_, i) => { const x = i % W, y = (i / W) | 0; return [((x + 1) % W) + y * W, ((x + W - 1) % W) + y * W, x + ((y + 1) % H) * W, x + ((y + H - 1) % H) * W]; });
  const local = (i, t) => { let e = -K * Math.cos(t) ** 2 + field * Math.cos(t); for (const j of NB[i]) e -= Math.cos(t - th[j]); return e; };
  function sweep() {
    const step = Math.min(3, 1.2 * Math.sqrt(T) + 0.3);
    for (let n = 0; n < N; n++) {
      const i = (Math.random() * N) | 0, t = th[i] + (Math.random() - 0.5) * 2 * step, dE = local(i, t) - local(i, th[i]);
      if (dE <= 0 || Math.random() < Math.exp(-dE / T)) th[i] = t;
    }
    if (pushing) {
      pushing++;
      if (pushing === PUSH) field = 0;
      if (pushing === PUSH + SETTLE) { pushing = 0; judge(); }
    }
  }
  const total = () => { let x = 0, y = 0; for (let i = 0; i < N; i++) { x += Math.sin(th[i]); y += Math.cos(th[i]); } return [x / N, y / N]; };
  const wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

  function draw() {
    if (!w) return;
    const pad = field ? Math.min(28, w * 0.06) : 0;   // room for the field arrows while the push is on
    const cell = Math.min((w - 2 * pad) / W, h / H), ox = (w - cell * W) / 2, oy = (h - cell * H) / 2;
    const R = cell * 0.43, L = cell * 0.31, lw = Math.max(1.8, cell * 0.085), hd = Math.max(3.5, cell * 0.16);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < N; i++) {
      const x = ox + (i % W + 0.5) * cell, y = oy + (((i / W) | 0) + 0.5) * cell, s = Math.sin(shown[i]), c = Math.cos(shown[i]);
      ctx.fillStyle = tint(c);
      ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
      const ex = x + s * L, ey = y - c * L;
      ctx.strokeStyle = ctx.fillStyle = INK; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(x - s * L, y + c * L); ctx.lineTo(ex - s * hd * 0.5, ey + c * hd * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex, ey);
      ctx.lineTo(ex - s * hd + c * hd * 0.62, ey + c * hd + s * hd * 0.62);
      ctx.lineTo(ex - s * hd - c * hd * 0.62, ey + c * hd - s * hd * 0.62); ctx.closePath(); ctx.fill();
    }
    if (field) {   // the reverse field: arrows down both sides (or up, if the magnet points down)
      const dir = field > 0 ? 1 : -1;
      ctx.strokeStyle = ctx.fillStyle = '#fff'; ctx.lineWidth = 2.5;
      for (const x of [pad * 0.45, w - pad * 0.45]) for (let n = 0; n < 3; n++) {
        const yc = h * (0.2 + n * 0.3), a = yc - dir * h * 0.08, b = yc + dir * h * 0.08;
        ctx.beginPath(); ctx.moveTo(x, a); ctx.lineTo(x, b - dir * 5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, b); ctx.lineTo(x - 5, b - dir * 8); ctx.lineTo(x + 5, b - dir * 8); ctx.closePath(); ctx.fill();
      }
    }
  }

  // the net magnetization as a needle in a dial, with the easy axis marked
  function needle(x, y) {
    const m = Math.hypot(x, y), R = 46, a = Math.atan2(x, y);
    const tx = 60 + Math.sin(a) * R * m, ty = 60 - Math.cos(a) * R * m, c = m > 0.05 ? tint(Math.cos(a)) : tint(0);
    const head = m * R > 12 ? `<path d="M${tx},${ty} l${(-Math.sin(a) * 12 + Math.cos(a) * 7).toFixed(1)},${(Math.cos(a) * 12 + Math.sin(a) * 7).toFixed(1)} l${(-Math.cos(a) * 14).toFixed(1)},${(-Math.sin(a) * 14).toFixed(1)}z" fill="${c}"/>` : '';
    dial.innerHTML = `<circle cx="60" cy="60" r="${R + 6}" fill="none" stroke="rgb(255 255 255 / 0.35)" stroke-width="1.5"/>
      ${K ? `<line x1="60" x2="60" y1="6" y2="114" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 4" opacity="0.7"/>` : ''}
      <line x1="60" y1="60" x2="${(tx - Math.sin(a) * Math.min(10, m * R)).toFixed(1)}" y2="${(ty + Math.cos(a) * Math.min(10, m * R)).toFixed(1)}" stroke="${c}" stroke-width="6" stroke-linecap="round"/>${head}
      <circle cx="60" cy="60" r="4" fill="#fff"/>`;
  }

  const P = { l: 10, r: 10, t: 22, b: 30 };
  function plot(m) {
    const Wd = svg.clientWidth, Hd = svg.clientHeight;
    if (!Wd) return;
    const X = t => P.l + t / 2.4 * (Wd - P.l - P.r), Y = v => Hd - P.b - v * (Hd - P.t - P.b);
    const raw = CURVES[k], tc = TC[k], flip = X(tc) + (Wd < 300 ? 30 : 125) > Wd - P.r;
    const c = raw.map((v, i) => (i && i < raw.length - 1 ? (raw[i - 1] + 2 * v + raw[i + 1]) / 4 : v));   // light smoothing of the sampled curve
    svg.setAttribute('viewBox', `0 0 ${Wd} ${Hd}`);
    svg.innerHTML = `<line class="grid" x1="${P.l}" x2="${Wd - P.r}" y1="${Y(0)}" y2="${Y(0)}"/>
      <line x1="${X(tc)}" x2="${X(tc)}" y1="${P.t - 6}" y2="${Y(0)}" stroke="#ffc53a" stroke-width="2" stroke-dasharray="4 4"/>
      <text x="${X(tc) + (flip ? -6 : 6)}" y="${P.t + 6}" class="name"${flip ? ' text-anchor="end"' : ''}>${Wd < 300 ? 'Tc' : 'Curie temperature'}</text>
      <path d="${c.map((v, i) => `${i ? 'L' : 'M'}${X((i + 1) * 0.04).toFixed(1)},${Y(v).toFixed(1)}`).join('')}" fill="none" stroke="#fff" stroke-width="2.5"/>
      <circle cx="${X(T)}" cy="${Y(Math.min(1, m))}" r="8" fill="#ffc53a" stroke="#1b1b1b" stroke-width="2"/>
      <text x="${P.l}" y="14">Magnetization</text>
      <text x="${P.l}" y="${Hd - 10}">Cold</text><text x="${Wd - P.r}" y="${Hd - 10}" text-anchor="end">Hot</text>`;
  }

  let smooth = 1, phaseShown = '';
  const phase = () => (T < TC[k] * 0.85 ? 'ordered' : T < TC[k] * 1.1 ? 'near' : 'disordered');
  function words() {
    if (pushing) return `<b>A reverse field is pushing every moment ${before > 0 ? 'down' : 'up'}.</b> Watch whether they stay that way once it switches off.`;
    if (result) return result;
    return {
      ordered: `<b>Below the Curie temperature, the moments line up</b> and the material is a magnet. ${K ? 'The anisotropy, K1, makes up and down the easy directions. Try pushing it with a reverse field.' : 'With no anisotropy, nothing holds the shared direction in place, so it slowly wanders.'}`,
      near: '<b>Near the Curie temperature, heat fights the alignment.</b> Patches point different ways and the magnetization drops fast.',
      disordered: '<b>Above the Curie temperature, the moments point every which way.</b> They cancel out, and the magnet is lost. Cool it down to bring it back.',
    }[phase()];
  }
  function judge() {
    const [, y] = total(), flipped = Math.sign(y) !== before;
    result = phase() === 'disordered' ? '<b>Above the Curie temperature there was no magnetization to flip.</b> Cool it down and push again.'
      : flipped ? `<b>It flipped, and stayed flipped.</b> ${K ? 'This anisotropy was too weak to hold the moments against the field.' : 'With no anisotropy, nothing pulls the moments back.'} A permanent magnet needs a large K1 so that this doesn't happen.`
      : `<b>It held.</b> The anisotropy, K1, pulled the moments back ${before > 0 ? 'up' : 'down'} once the field switched off. That resistance to flipping is what makes a magnet permanent.`;
    push.disabled = false; push.textContent = 'Push with a reverse field';
    report(true);
  }
  function report(force) {
    const [x, y] = total(), m = Math.hypot(x, y);
    smooth += (m - smooth) * (force ? 1 : 0.08);
    const key = (pushing ? 'push' : result || phase()) + k;
    if (force || key !== phaseShown) { phaseShown = key; say.innerHTML = words(); }
    plot(smooth); needle(x, y);
  }
  function label() {
    const r = Math.round(T / TC[k] * 100);
    tOut.textContent = `${r}% of the Curie temperature`;
    tIn.setAttribute('aria-valuetext', tOut.textContent);
  }

  tIn.addEventListener('input', () => { T = tIn.value / 50; result = ''; label(); report(true); });
  root.querySelectorAll('input[name=aniso]').forEach(r => r.addEventListener('change', () => { k = +r.value; K = KS[k]; result = ''; label(); report(true); }));
  push.addEventListener('click', () => {
    const [, y] = total();
    before = y < 0 ? -1 : 1;              // push against whichever way it points now
    result = ''; field = FIELD * before; pushing = 1; push.disabled = true; push.textContent = 'Pushing…'; report(true); draw(); });

  for (let i = 0; i < 300; i++) sweep();
  shown.set(th);
  label();
  new ResizeObserver(() => plot(smooth)).observe(svg);
  report(true);
  let acc = 0, still = 0;
  watch(canvas, (cw, ch, ratio) => { w = cw; h = ch; ctx.setTransform(ratio, 0, 0, ratio, 0, 0); draw(); },
    dt => {
      acc += dt * RATE;
      let n = 0;
      while (acc >= 1 && n < 3) { sweep(); acc -= 1; n++; }
      if (n) report();
      if (calm.matches) {   // no easing: jump to the simulated state twice a second
        still += dt; if (still < 0.5) return; still = 0; shown.set(th); draw(); return;
      }
      const f = 1 - Math.exp(-dt * 9);
      for (let i = 0; i < N; i++) shown[i] += wrap(th[i] - shown[i]) * f;
      draw();
    }, () => draw());
}

if (root) init();
