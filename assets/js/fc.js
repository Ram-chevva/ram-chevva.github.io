/* FC2 / FC3 explainer: energy of one bond against stretch u,
   E = 1/2 FC2 u^2 + 1/6 FC3 u^3 + 1/24 FC4 u^4 (a small fixed FC4 keeps the well closed),
   with an atom rolling in it at a fixed energy. */

import { watch, color } from './figures.js';

const root = document.querySelector('.fc');
if (root) init();

function init() {
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const k2In = root.querySelector('#k2'), k3In = root.querySelector('#k3');
  const meters = root.querySelector('#fc-meters'), say = root.querySelector('#fc-say');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const K4 = 6, EN = 0.32;              // fixed quartic term and the atom's energy
  let k2 = 1, k3 = 0, u = 0, v = 0, w = 0, h = 0, ink, trail = [];
  const E = (x, a = k2, b = k3) => 0.5 * a * x * x + b * x ** 3 / 6 + K4 * x ** 4 / 24;
  const F = x => -(k2 * x + k3 * x * x / 2 + K4 * x ** 3 / 6);
  function turning(sign) { // where E = EN on one side
    let lo = 0, hi = sign;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; (E(m) < EN ? (lo = m) : (hi = m)); }
    return lo;
  }
  function read() {
    k2 = k2In.value / 100 * 4; k3 = k3In.value / 100 * -9;   // negative FC3: stretching is easier than squeezing
    u = turning(1); v = 0; trail = [];
    const freq = Math.sqrt(k2 / 6.4), coll = Math.min(1, (k3 / k2) ** 2 / (9 / 4) ** 2);
    const word = x => (x > 0.66 ? 'high' : x > 0.33 ? 'medium' : x > 0 ? 'low' : 'none');
    meters.innerHTML = [['Vibration frequency, set by FC2', freq], ['Phonon collisions, set mostly by FC3', coll]]
      .map(([n, x]) => `<div><dt>${n}</dt><dd>${word(x)}</dd><i style="--w:${x * 100}"></i></div>`).join('');
    say.innerHTML = !k3
      ? '<b>With no FC3, the well is perfectly symmetric.</b> Vibrations never scatter off one another, so in this ideal picture heat would flow without limit.'
      : coll > 0.45 ? '<b>A strongly lopsided well.</b> Vibrations collide often, so heat flows poorly. Crystals like this are good thermal insulators.'
      : '<b>A slightly lopsided well.</b> Some collisions limit the heat flow. Stiff springs with little lopsidedness are what make diamond such a good conductor.';
  }
  const paint = () => { ink = { line: color('--accent', canvas), quiet: color('--quiet', canvas), ink: color('--ink', canvas), track: color('--track', canvas) }; };
  const P = { l: 16, r: 16, t: 18, b: 34 }, U = 1.15, EMAX = 0.75;
  function draw() {
    if (!w) return;
    if (!ink) paint();
    const X = x => P.l + (x + U) / (2 * U) * (w - P.l - P.r), Y = e => h - P.b - Math.min(e, EMAX) / EMAX * (h - P.t - P.b);
    ctx.clearRect(0, 0, w, h);
    const Yr = e => h - P.b - e / EMAX * (h - P.t - P.b);
    const curve = (a, b) => { ctx.save(); ctx.beginPath(); ctx.rect(0, P.t + 6, w, h); ctx.clip(); ctx.beginPath(); for (let i = 0; i <= 160; i++) { const x = -U + 2 * U * i / 160; i ? ctx.lineTo(X(x), Yr(E(x, a, b))) : ctx.moveTo(X(x), Yr(E(x, a, b))); } ctx.stroke(); ctx.restore(); };
    ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.strokeStyle = ink.quiet; curve(k2, 0); ctx.setLineDash([]);
    ctx.lineWidth = 3.5; ctx.strokeStyle = ink.line; curve(k2, k3);
    ctx.strokeStyle = ink.track; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(P.l, Y(0) + 0.5); ctx.lineTo(w - P.r, Y(0) + 0.5); ctx.stroke();
    ctx.fillStyle = ink.quiet; ctx.font = '500 13px "Mona Sans", system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.fillText('← Squeezed', P.l, h - 10); ctx.textAlign = 'right'; ctx.fillText('Stretched →', w - P.r, h - 10);
    ctx.textAlign = 'center'; ctx.fillText('Dashed: FC2 only', w / 2, P.t);
    // the atom, with a short fading trail
    trail.push(u); if (trail.length > 14) trail.shift();
    trail.forEach((x, i) => { ctx.globalAlpha = (i + 1) / trail.length * 0.35; ctx.fillStyle = '#ffc53a'; ctx.beginPath(); ctx.arc(X(x), Y(E(x)) - 11, 9, 0, 7); ctx.fill(); });
    ctx.globalAlpha = 1; ctx.fillStyle = '#ffc53a'; ctx.strokeStyle = ink.ink; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(X(u), Y(E(u)) - 11, 11, 0, 7); ctx.fill(); ctx.stroke();
  }
  function tick(dt) {
    if (calm.matches) return;
    const steps = 20, d = dt * 2.2 / steps;
    for (let i = 0; i < steps; i++) { v += F(u) * d; u += v * d; }
    draw();
  }
  k2In.addEventListener('input', () => { read(); draw(); });
  k3In.addEventListener('input', () => { read(); draw(); });
  read();
  watch(canvas, (cw, ch, ratio) => { w = cw; h = ch; ctx.setTransform(ratio, 0, 0, ratio, 0, 0); draw(); }, tick, () => { paint(); draw(); });
}
