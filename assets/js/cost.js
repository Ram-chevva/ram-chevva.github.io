/* The cost demo on the research page. A toy crystal of 24 atoms.
   It shows what each route does. The speeds are for illustration only. */

import { watch, color } from './figures.js';

const root = document.querySelector('.cost');
if (root) init();

function init() {
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const say = root.querySelector('.readout'), runText = root.querySelector('#run-text');
  const [oneBar, allBar] = root.querySelectorAll('.prog i');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const COLS = 6, ROWS = 4, N = COLS * ROWS;
  const SECONDS = { dft: 0.8, ml: 0.06 };   // time per run in this toy
  const LINES = {
    'dft one': '<b>The classic recipe.</b> Every run is a slow quantum-mechanical calculation, and there are many of them.',
    'dft all': '<b>Fewer runs, each still slow.</b> All atoms move a little each time, and the forces are untangled afterwards with a fit.',
    'ml one': '<b>Many runs, each over in a moment.</b> A model trained on earlier calculations supplies the forces, so accuracy now depends on that model.',
    'ml all': '<b>Few runs, and fast ones.</b> Whether the answer can still be trusted is the question.',
  };
  const u = new Float32Array(N * 2);
  let force = 'dft', move = 'one', run = 0, runs = N, p = 0, playing = false, w = 0, h = 0, ink;

  function displace() {
    u.fill(0);
    const nudge = (i, size) => { const a = Math.random() * 6.283; u[i * 2] = Math.cos(a) * size; u[i * 2 + 1] = Math.sin(a) * size; };
    if (move === 'one') nudge(run, 0.26); else for (let i = 0; i < N; i++) nudge(i, 0.1 + Math.random() * 0.1);
  }
  function start(play = true) {
    runs = move === 'one' ? N : 4; run = 0; p = 0; playing = play;
    displace(); say.innerHTML = LINES[force + ' ' + move]; report(); draw();
  }
  function report() {
    const done = run >= runs;
    runText.textContent = done ? `All ${runs} runs done` : `Run ${run + 1} of ${runs}`;
    oneBar.style.setProperty('--w', done ? 100 : p * 100);
    allBar.style.setProperty('--w', Math.min(100, (run + (done ? 0 : p)) / runs * 100));
  }
  function tick(dt) {
    if (!playing) return;
    p += dt / SECONDS[force];
    while (p >= 1 && playing) {
      p -= 1; run++;
      if (run >= runs) { playing = false; p = 1; } else displace();
    }
    report(); draw();
  }

  const paint = () => { ink = { far: color('--fig-far', canvas), near: color('--fig-near', canvas), hot: color('--hot', canvas) }; };
  function draw() {
    if (!w) return;
    if (!ink) paint();
    const g = Math.min(w / (COLS + 0.6), h / (ROWS + 0.2)), ox = (w - (COLS - 1) * g) / 2, oy = (h - (ROWS - 1) * g) / 2;
    const at = i => [ox + (i % COLS + u[i * 2]) * g, oy + (Math.floor(i / COLS) + u[i * 2 + 1]) * g];
    const pairs = [];
    for (let i = 0; i < N; i++) { if (i % COLS < COLS - 1) pairs.push([i, i + 1]); if (i + COLS < N) pairs.push([i, i + COLS]); }
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round'; ctx.strokeStyle = ink.far; ctx.lineWidth = Math.max(2, g * 0.05);
    ctx.beginPath();
    for (const [i, j] of pairs) { const a = at(i), b = at(j); ctx.moveTo(...a); ctx.lineTo(...b); }
    ctx.stroke();
    // forces: each atom is pulled toward where its neighbors went
    const F = new Float32Array(N * 2);
    for (const [i, j] of pairs) for (const c of [0, 1]) { const q = u[j * 2 + c] - u[i * 2 + c]; F[i * 2 + c] += q; F[j * 2 + c] -= q; }
    for (let i = 0; i < N; i++) {
      const [x, y] = at(i), moved = u[i * 2] || u[i * 2 + 1];
      ctx.fillStyle = moved ? ink.hot : ink.near;
      ctx.beginPath(); ctx.arc(x, y, g * 0.15, 0, 7); ctx.fill();
    }
    // arrows fade in while the forces are being worked out
    ctx.globalAlpha = Math.min(1, run >= runs ? 1 : p * 1.2); ctx.strokeStyle = ctx.fillStyle = '#fff'; ctx.lineWidth = Math.max(1.5, g * 0.035);
    for (let i = 0; i < N; i++) {
      const fx = F[i * 2], fy = F[i * 2 + 1], size = Math.hypot(fx, fy);
      if (size < 0.02) continue;
      const [x, y] = at(i), len = Math.min(0.48, size * 0.9) * g, ex = x + fx / size * len, ey = y + fy / size * len, a = Math.atan2(fy, fx), head = g * 0.09;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex + Math.cos(a) * head, ey + Math.sin(a) * head);
      ctx.lineTo(ex + Math.cos(a + 2.5) * head, ey + Math.sin(a + 2.5) * head); ctx.lineTo(ex + Math.cos(a - 2.5) * head, ey + Math.sin(a - 2.5) * head); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  root.querySelectorAll('input[name=force]').forEach(r => r.addEventListener('change', () => { force = r.value; start(); }));
  root.querySelectorAll('input[name=move]').forEach(r => r.addEventListener('change', () => { move = r.value; start(); }));
  root.querySelector('#run-again').addEventListener('click', () => start());

  start(false);
  watch(canvas, (cw, ch, ratio) => { w = cw; h = ch; ctx.setTransform(ratio, 0, 0, ratio, 0, 0); draw(); }, tick, () => { paint(); draw(); }, () => { if (!calm.matches) start(); });
}
