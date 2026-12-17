/* FC2 / FC3 demo. A 16-atom toy shows what each route does;
   the bars below it are measured end-to-end times for MgO from the LTC_BTE study. */

import { watch, color } from './figures.js';

const root = document.querySelector('.cost');
if (root) init();

function init() {
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const say = root.querySelector('.readout'), prog = root.querySelector('#prog'), speed = root.querySelector('#speed');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const C = 4, N = C * C;
  const SECONDS = { dft: 0.55, ml: 0.04 };
  // measured on MgO: speed-up over DFT with finite displacement
  const MGO = [['dft fd', 'DFT, one or two at a time', 1], ['dft ols', 'DFT, all at once', 8], ['ml fd', 'ML potential, one or two', 38], ['ml ols', 'ML potential, all at once', 140]];
  // toy displacement lists
  const pairs = [];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const d = Math.hypot(i % C - j % C, ((i / C) | 0) - ((j / C) | 0));
    if (d < 1.5) pairs.push([i, j]);
  }
  const FD = [...Array.from({ length: N }, (_, i) => ({ stage: 'FC2', moved: [i] })), ...pairs.map(p => ({ stage: 'FC3', moved: p }))];
  const OLS = Array.from({ length: 6 }, () => ({ stage: 'both', moved: 'all' }));
  const LINES = {
    'dft fd': '<b>The classic route.</b> Every run is a full DFT calculation. FC2 needs one run per moved atom; FC3 needs one per pair of nearby atoms, so it takes most of the time.',
    'dft ols': '<b>Far fewer runs, each still a DFT calculation.</b> Every atom moves a little at random in each snapshot, and FC2 and FC3 are fitted together from all of them.',
    'ml fd': '<b>The same runs, each over in a moment.</b> A machine-learned potential replaces DFT, so accuracy now depends on that model.',
    'ml ols': '<b>Few runs, and fast ones.</b> The fastest route. In my study its answers matched the machine-learned finite-displacement route to within a median of 0.6%.',
  };
  const u = new Float32Array(N * 2);
  let force = 'dft', move = 'fd', list = FD, run = 0, p = 0, playing = false, w = 0, h = 0, ink;

  function displace() {
    u.fill(0);
    const job = list[Math.min(run, list.length - 1)];
    const nudge = (i, size) => { const a = Math.random() * 6.283; u[i * 2] = Math.cos(a) * size; u[i * 2 + 1] = Math.sin(a) * size; };
    if (job.moved === 'all') for (let i = 0; i < N; i++) nudge(i, 0.08 + Math.random() * 0.1);
    else job.moved.forEach(i => nudge(i, 0.24));
  }
  function start(play = true) {
    list = move === 'fd' ? FD : OLS; run = 0; p = 0; playing = play;
    displace(); say.innerHTML = LINES[force + ' ' + move]; bars(); report(); draw();
  }
  function bars() {
    const key = force + ' ' + move, max = Math.log10(200);
    speed.innerHTML = '<h3>Measured on MgO, start to finish</h3>' + MGO.map(([k, name, s]) =>
      `<div class="${k === key ? 'on' : ''}"><span>${name}</span><i style="--w:${(1 - Math.log10(s) / max) * 100}"></i><b>${s === 1 ? 'baseline' : (s === 140 ? 'about 140×' : s + '×') + ' faster'}</b></div>`).join('');
  }
  function report() {
    const done = run >= list.length, rows = move === 'fd'
      ? [['FC2', N, Math.min(run, N)], ['FC3', pairs.length, Math.max(0, Math.min(run - N, pairs.length))]]
      : [['FC2 + FC3', list.length, Math.min(run, list.length)]];
    const now = done ? 'All runs done' : list[run].stage === 'both' ? `Snapshot ${run + 1}: every atom moved` : list[run].stage === 'FC2' ? 'FC2: one atom moved' : 'FC3: two atoms moved';
    prog.innerHTML = `<div><span>${now}</span><span></span></div>` + rows.map(([name, total, n]) =>
      `<div><span>${name}: ${n} of ${total} runs</span><span class="bar"><i style="--w:${n / total * 100}"></i></span></div>`).join('');
  }
  function tick(dt) {
    if (!playing) return;
    p += dt / SECONDS[force];
    let changed = false;
    while (p >= 1 && playing) {
      p -= 1; run++; changed = true;
      if (run >= list.length) { playing = false; p = 1; } else displace();
    }
    if (changed || force === 'dft') report();
    draw();
  }

  const paint = () => { ink = { far: color('--fig-far', canvas), near: color('--fig-near', canvas) }; };
  function draw() {
    if (!w) return;
    if (!ink) paint();
    const g = Math.min(w / (C + 0.8), h / (C + 0.4)), ox = (w - (C - 1) * g) / 2, oy = (h - (C - 1) * g) / 2;
    const at = i => [ox + (i % C + u[i * 2]) * g, oy + (((i / C) | 0) + u[i * 2 + 1]) * g];
    const bonds = [];
    for (let i = 0; i < N; i++) { if (i % C < C - 1) bonds.push([i, i + 1]); if (i + C < N) bonds.push([i, i + C]); }
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round'; ctx.strokeStyle = ink.far; ctx.lineWidth = Math.max(2, g * 0.05);
    ctx.beginPath();
    for (const [i, j] of bonds) { const a = at(i), b = at(j); ctx.moveTo(...a); ctx.lineTo(...b); }
    ctx.stroke();
    const F = new Float32Array(N * 2);
    for (const [i, j] of bonds) for (const c of [0, 1]) { const q = u[j * 2 + c] - u[i * 2 + c]; F[i * 2 + c] += q; F[j * 2 + c] -= q; }
    for (let i = 0; i < N; i++) {
      const [x, y] = at(i), moved = u[i * 2] || u[i * 2 + 1];
      ctx.fillStyle = moved && run < list.length ? '#ffc53a' : ink.near;
      ctx.beginPath(); ctx.arc(x, y, g * 0.15, 0, 7); ctx.fill();
    }
    if (run >= list.length) return;
    ctx.globalAlpha = Math.min(1, p * 1.3); ctx.strokeStyle = ctx.fillStyle = '#fff'; ctx.lineWidth = Math.max(1.5, g * 0.035);
    for (let i = 0; i < N; i++) {
      const fx = F[i * 2], fy = F[i * 2 + 1], size = Math.hypot(fx, fy);
      if (size < 0.02) continue;
      const [x, y] = at(i), len = Math.min(0.46, size * 1.1) * g, ex = x + fx / size * len, ey = y + fy / size * len, a = Math.atan2(fy, fx), hd = g * 0.09;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex + Math.cos(a) * hd, ey + Math.sin(a) * hd);
      ctx.lineTo(ex + Math.cos(a + 2.5) * hd, ey + Math.sin(a + 2.5) * hd); ctx.lineTo(ex + Math.cos(a - 2.5) * hd, ey + Math.sin(a - 2.5) * hd); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  root.querySelectorAll('input[name=force]').forEach(r => r.addEventListener('change', () => { force = r.value; start(); }));
  root.querySelectorAll('input[name=move]').forEach(r => r.addEventListener('change', () => { move = r.value; start(); }));
  root.querySelector('#run-again').addEventListener('click', () => start());
  start(false);
  watch(canvas, (cw, ch, ratio) => { w = cw; h = ch; ctx.setTransform(ratio, 0, 0, ratio, 0, 0); draw(); }, tick, () => { paint(); draw(); }, () => { if (!calm.matches) start(); });
}
