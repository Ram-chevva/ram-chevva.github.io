/* Vibrations of a chain with two kinds of atoms, the textbook model of a phonon.
   <div class="chain" data-chain="full|compact"> */

import { watch, color } from './figures.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* Spring constant 1, light mass 1, heavy mass M, repeat distance 1. k runs from 0 to pi. */
function wave(k, M, upper) {
  const a = 1 + 1 / M, s = Math.sin(k / 2);
  const root = Math.sqrt(Math.max(0, a * a - 4 * s * s / M));
  const w = Math.sqrt(Math.max(0, upper ? a + root : a - root));
  // (2 - m w^2) A = 2 cos(k/2) B, written so neither side divides by zero
  let A = 2 * Math.cos(k / 2), B = 2 - w * w;
  if (Math.abs(A) + Math.abs(B) < 1e-6) { A = 2 - M * w * w; B = 2 * Math.cos(k / 2); }
  const n = Math.hypot(A, B) || 1;
  return { w, light: A / n, heavy: B / n };
}
const velocity = (k, M, upper) => {
  const d = 1e-3, lo = Math.max(1e-4, k - d), hi = Math.min(Math.PI, k + d);
  return Math.abs((wave(hi, M, upper).w - wave(lo, M, upper).w) / (hi - lo));
};

let count = 0;
export function chain(root) {
  const full = root.dataset.chain === 'full', id = 'chain' + ++count;
  root.classList.toggle('compact', !full);
  root.innerHTML = `
    <canvas aria-hidden="true"></canvas>
    <div class="controls">
      <label class="slider" for="${id}-k"><b>Wavelength</b>
        <input id="${id}-k" type="range" min="4" max="100" value="24">
        <span class="ends"><span>Long</span><span>Short</span></span></label>
      <label class="slider" for="${id}-m"><b>Weight of the heavy atoms</b>
        <input id="${id}-m" type="range" min="10" max="50" value="25">
        <span class="ends"><span>Equal</span><span>5 times heavier</span></span></label>
      ${full ? `<fieldset class="seg"><legend>Kind of vibration</legend>
        <label><input type="radio" name="${id}-b" value="0" checked><span>Acoustic</span></label>
        <label><input type="radio" name="${id}-b" value="1"><span>Optical</span></label></fieldset>` : ''}
    </div>
    ${full ? `<div class="under"><svg class="plot" role="img" aria-label="Frequency against wavelength for both kinds of vibration, with the current one marked"></svg><div class="say" aria-live="polite"></div></div>`
           : `<div class="say" aria-live="polite"></div>`}`;

  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const kIn = root.querySelector(`#${id}-k`), mIn = root.querySelector(`#${id}-m`), say = root.querySelector('.say'), svg = root.querySelector('svg');
  const state = { k: 0, M: 2.5, upper: false };
  let w = 0, h = 0, phase = 0, ink;

  const paint = () => { ink = { light: color('--s3'), heavy: color('--s1'), bond: color('--quiet') }; };
  function draw() {
    if (!w) return;
    if (!ink) paint();
    const { k, M, upper } = state, m = wave(k, M, upper);
    const gap = Math.max(26, Math.min(44, w / 22)), n = Math.ceil(w / gap) + 2, amp = h * 0.27;
    const pts = [];
    for (let i = -1; i < n; i++) {
      const heavy = Math.abs(i % 2) === 1;
      pts.push([i * gap + gap / 2, h / 2 - amp * (heavy ? m.heavy : m.light) * Math.cos(k * i / 2 - phase), heavy]);
    }
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = ink.bond; ctx.lineWidth = 2.5; ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    for (const [x, y, heavy] of pts) {
      ctx.fillStyle = heavy ? ink.heavy : ink.light;
      ctx.beginPath(); ctx.arc(x, y, gap * 0.21 * (heavy ? Math.cbrt(M) : 1), 0, 7); ctx.fill();
    }
  }

  /* dispersion curve */
  const P = { l: 14, r: 14, t: 34, b: 40 };
  function plot() {
    if (!svg) return;
    const W = svg.clientWidth, H = svg.clientHeight, top = Math.sqrt(2 * (1 + 1)) * 1.06;
    if (!W) return;
    const X = k => P.l + k / Math.PI * (W - P.l - P.r), Y = f => H - P.b - f / top * (H - P.t - P.b);
    const path = upper => Array.from({ length: 81 }, (_, i) => { const k = Math.PI * i / 80; return `${i ? 'L' : 'M'}${X(k).toFixed(1)},${Y(wave(k, state.M, upper).w).toFixed(1)}`; }).join('');
    const now = wave(state.k, state.M, state.upper).w;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `<line class="grid" x1="${P.l}" x2="${W - P.r}" y1="${H - P.b}" y2="${H - P.b}"/>
      <path class="curve" d="${path(true)}" stroke="var(--s3)" opacity="${state.upper ? 1 : .55}"/>
      <path class="curve" d="${path(false)}" stroke="var(--s1)" opacity="${state.upper ? .55 : 1}"/>
      <text class="name" x="${P.l}" y="${Y(wave(0, state.M, true).w) - 12}">Optical</text>
      <text class="name" x="${W - P.r}" y="${Y(wave(Math.PI, state.M, false).w) + 28}" text-anchor="end">Acoustic</text>
      <text x="${P.l}" y="16">Frequency</text>
      <text x="${P.l}" y="${H - 12}">Long waves</text><text x="${W - P.r}" y="${H - 12}" text-anchor="end">Short waves</text>
      <circle cx="${X(state.k)}" cy="${Y(now)}" r="10" fill="var(--hot)" stroke="var(--ink)" stroke-width="2.5"/>`;
  }
  if (svg) {
    let grip = false;
    const go = e => {
      const r = svg.getBoundingClientRect(), k = Math.max(.04, Math.min(1, (e.clientX - r.left - P.l) / (r.width - P.l - P.r)));
      if (e.type === 'pointerdown') {
        const top = 2 * 1.06, f = (r.height - P.b - (e.clientY - r.top)) / (r.height - P.t - P.b) * top;
        const K = k * Math.PI, up = Math.abs(f - wave(K, state.M, true).w) < Math.abs(f - wave(K, state.M, false).w);
        root.querySelector(`input[name="${id}-b"][value="${+up}"]`).checked = true;
      }
      kIn.value = Math.round(k * 100); read();
    };
    svg.addEventListener('pointerdown', e => { grip = true; svg.setPointerCapture(e.pointerId); go(e); });
    svg.addEventListener('pointermove', e => grip && go(e));
    for (const end of ['pointerup', 'pointercancel']) svg.addEventListener(end, () => { grip = false; });
    new ResizeObserver(plot).observe(svg);
  }

  function read() {
    state.k = kIn.value / 100 * Math.PI;
    state.M = mIn.value / 10;
    state.upper = root.querySelector(`input[name="${id}-b"]:checked`)?.value === '1';
    const { k, M, upper } = state, share = Math.round(velocity(k, M, upper) / velocity(.02, M, false) * 100);
    const equal = M < 1.05;
    let line;
    if (!upper && k < .9) line = 'Neighbors move together. This is an ordinary sound wave, and it carries heat well.';
    else if (!upper && k > 2.75) line = equal ? 'With equal atoms there is no gap here, so the wave keeps moving.' : 'Only the heavy atoms are moving. The wave stands almost still, so it moves very little heat.';
    else if (!upper) line = 'As the wave gets shorter it slows down, and it carries less heat.';
    else if (k < .9) line = 'Neighbors move against each other. The frequency is high, but the wave hardly travels.';
    else if (k > 2.75) line = equal ? 'With equal atoms the two curves meet, and this is the same wave as the acoustic one.' : 'Only the light atoms are moving, and the wave stands almost still.';
    else line = 'Optical waves travel slowly, so they usually carry only a small part of the heat.';
    say.innerHTML = `<p><b>Energy travels at ${share}% of the speed of sound.</b> ${line}</p>`;
    kIn.setAttribute('aria-valuetext', `${share}% of the speed of sound`);
    draw(); plot();
  }
  kIn.addEventListener('input', read); mIn.addEventListener('input', read);
  root.querySelectorAll('input[type=radio]').forEach(r => r.addEventListener('change', read));

  read();
  watch(canvas, (cw, ch, ratio) => { w = cw; h = ch; ctx.setTransform(ratio, 0, 0, ratio, 0, 0); draw(); },
    dt => { if (!calm.matches) { phase += dt * wave(state.k, state.M, state.upper).w * 3; draw(); } }, () => { paint(); draw(); plot(); });
}

document.querySelectorAll('[data-chain]').forEach(chain);
