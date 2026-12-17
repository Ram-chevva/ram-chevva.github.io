/* Crystal structure prediction demo. Each try is a new formula with its own made-up
   energy map: brighter is lower energy, and the ring is the true structure, the
   deepest point, and the decoys are nearly as deep. A generator proposes 20 structures. The top-1 is either the first
   sample, which is what MR@1 measures for a generator on its own, or the choice of a
   learned picker, modelled as an imperfect energy score.
   The rates are tuned to resemble real ones on MP-20: about 65% top-1 and 76% for
   any of 20 (my CrystalGRPO replication: 65.6% and 76.4%). */

import { watch, color } from './figures.js';

const root = document.querySelector('.csp');
if (root) init();

function init() {
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const say = root.querySelector('.readout'), mr1 = root.querySelector('#mr1'), mr20 = root.querySelector('#mr20');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const MATCH = 0.05, H = 0.75, NOISE = 0.3;
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283 * v); };
  const rand = (a, b) => a + Math.random() * (b - a);
  let wells = [], map = null, w = 0, h = 0, picks = [], born = 0, chooser = 'first', tally = {}, ink = null;
  const count = () => (tally[chooser] ||= [0, 0, 0]);
  const energy = (x, y) => {
    let e = 0.05 * Math.sin(x * 23) * Math.cos(y * 19) + 0.03 * Math.sin((x + y) * 31);
    for (const [cx, cy, d, s] of wells) e -= d * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * s * s));
    return e;
  };

  // a new formula: the true well (deepest) and three or four decoys that are nearly as deep
  function formula() {
    wells = [];
    const n = 4 + (Math.random() < 0.5);
    for (let tries = 0; wells.length < n; tries++) {
      if (tries > 400) { wells = []; tries = 0; }          // start again if the wells don't fit
      const x = rand(0.12, 0.88), y = rand(0.12, H - 0.12);
      if (wells.some(([a, b]) => Math.hypot(a - x, b - y) < 0.24)) continue;
      wells.push(wells.length ? [x, y, rand(0.9, 0.99), rand(0.06, 0.1)] : [x, y, 1, 0.075]);
    }
    paintMap();
  }
  function paintMap() {
    if (!wells.length) return;
    ink = { far: color('--fig-far', canvas), near: color('--fig-near', canvas), tone: color('--tone', canvas) };
    const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const A = hex(ink.tone), B = hex(ink.far), C = hex(ink.near);
    const MW = 160, MH = 120, img = new ImageData(MW, MH);
    for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
      const e = energy((i + 0.5) / MW, (j + 0.5) / MH * H);
      let t = Math.max(0, Math.min(1, (0.15 - e) / 1.1));
      t = Math.round(t * 9) / 9;                                   // contour bands
      const c = t < 0.5 ? A.map((v, k) => v + (B[k] - v) * t * 2) : B.map((v, k) => v + (C[k] - v) * (t - 0.5) * 2);
      img.data.set([c[0], c[1], c[2], 255], (j * MW + i) * 4);
    }
    map = document.createElement('canvas'); map.width = MW; map.height = MH; map.getContext('2d').putImageData(img, 0, 0);
  }

  function propose() {
    formula();
    // how often this generator samples the true structure for this formula:
    // never for about a fifth of formulas, rarely for some, usually for most
    const r = Math.random(), p = r < 0.22 ? 0 : r < 0.38 ? rand(0.15, 0.65) : rand(0.8, 1);
    const [tx, ty] = wells[0];
    picks = [];
    for (let n = 0; n < 20; n++) {
      let x, y;
      if (Math.random() < p) { const a = rand(0, 6.283), d = MATCH * 0.75 * Math.sqrt(Math.random()); x = tx + Math.cos(a) * d; y = ty + Math.sin(a) * d; }
      else if (Math.random() < 0.4) { const a = rand(0, 6.283), d = MATCH * rand(1.4, 2.6); x = tx + Math.cos(a) * d; y = ty + Math.sin(a) * d; }   // close, but not a match
      else { const [cx, cy, , s] = wells[1 + ((Math.random() * (wells.length - 1)) | 0)]; x = cx + gauss() * s * 0.6; y = cy + gauss() * s * 0.6; }
      x = Math.max(0.01, Math.min(0.99, x)); y = Math.max(0.01, Math.min(H - 0.01, y));
      const e = energy(x, y);
      picks.push({ x, y, score: e + gauss() * NOISE, hit: Math.hypot(x - tx, y - ty) < MATCH });
    }
    const top = chooser === 'first' ? picks[0] : picks.reduce((a, b) => (b.score < a.score ? b : a));
    top.best = true;
    const any = picks.some(q => q.hit), t = count();
    t[0]++; t[1] += top.hit; t[2] += any;
    return [any, top.hit];
  }
  function run(times) {
    let last;
    for (let i = 0; i < times; i++) last = propose();
    born = performance.now();
    report(...last, times);
    draw();
  }
  function report(any, first, times = 1) {
    const t = count(), who = chooser === 'first' ? 'the first sample' : 'the picker';
    const pct = (a, b) => `${Math.round(100 * a / b)}%`;
    mr1.textContent = t[0] ? pct(t[1], t[0]) : '–';
    mr20.textContent = t[0] ? pct(t[2], t[0]) : '–';
    const note = root.querySelector('#csp-n');
    note.hidden = !t[0];
    note.textContent = t[0] ? `Counted over ${t[0]} formula${t[0] > 1 ? 's' : ''}, with ${chooser === 'first' ? 'the first sample' : 'the picker\'s choice'} as the top-1.` : '';
    if (!t[0]) {
      say.innerHTML = '<b>Each try is a new formula with its own energy map.</b> The ring marks the true structure, the deepest point. Each dot is one of 20 proposed structures, and the circled one is the top-1.';
      return;
    }
    const verdict = !any ? 'Missed: none of the 20 proposals landed in the ring.'
      : first ? `Found it, and ${who} made it the top-1.`
      : `The true structure was among the 20, but ${who} made a different one the top-1.`;
    const more = t[0] < 10 ? ' Try more formulas to see the two rates settle.'
      : chooser === 'first' ? ' The gap between the two rates is structures the model found but didn\'t put first. Switch to the picker to close part of it.'
      : ' The picker closes part of the gap. It can only choose among what the model proposed, so it can never beat the any-of-20 rate.';
    say.innerHTML = `<b>${times > 1 ? `Tried ${times} formulas. On the last one: ` : ''}${verdict}</b>${more}`;
  }
  function draw(now = performance.now()) {
    if (!w || !map) return;
    const s = Math.min(w, h / H), ox = (w - s) / 2, oy = (h - s * H) / 2;
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(map, ox, oy, s, s * H);
    const P = (x, y) => [ox + x * s, oy + y * s];
    const [tx, ty] = P(wells[0][0], wells[0][1]);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.arc(tx, ty, MATCH * s, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    const grow = calm.matches ? 1 : Math.min(1, (now - born) / 450);
    const R = Math.max(3.5, s / 95);
    picks.forEach((p, i) => {
      const k = Math.max(0, Math.min(1, grow * 20 - i)), [x, y] = P(p.x, p.y);
      if (!k) return;
      ctx.fillStyle = p.hit ? '#ffc53a' : '#1b1b1b'; ctx.strokeStyle = p.hit ? '#1b1b1b' : '#fff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x, y, R * k, 0, 7); ctx.fill(); ctx.stroke();
    });
    const top = picks.find(p => p.best);
    if (top && grow === 1) {
      const [x, y] = P(top.x, top.y), right = x > ox + s * 0.78;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, R + 7, 0, 7); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '650 13px "Mona Sans", system-ui, sans-serif';
      ctx.textAlign = right ? 'right' : 'left';
      ctx.fillText('Top-1', x + (right ? -(R + 11) : R + 11), y - R - 8);
    }
    const left = tx > ox + s * 0.7;
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.font = '600 12px "Mona Sans", system-ui, sans-serif'; ctx.textAlign = left ? 'right' : 'left';
    ctx.fillText('True structure', tx + (left ? -1 : 1) * (MATCH * s + 6), ty + MATCH * s + 16);
  }

  root.querySelector('#propose').addEventListener('click', () => run(1));
  root.querySelector('#propose-10').addEventListener('click', () => run(10));
  root.querySelector('#csp-reset').addEventListener('click', () => { tally = {}; picks = []; report(); draw(); });
  root.querySelectorAll('input[name=csp-pick]').forEach(r => r.addEventListener('change', () => { chooser = r.value; picks.forEach(p => { p.best = false; }); report(); draw(); }));
  formula();
  report();
  watch(canvas, (cw, ch, ratio) => { w = cw; h = ch; ctx.setTransform(ratio, 0, 0, ratio, 0, 0); draw(); },
    () => { if (performance.now() - born < 600) draw(); }, () => { paintMap(); draw(); });
}
