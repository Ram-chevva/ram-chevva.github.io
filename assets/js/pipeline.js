/* The search demo on the research page: a toy version of the training loop.
   Every number in it is made up. Each dot is one proposed crystal. */

import { watch, color, glow } from './figures.js';

const root = document.querySelector('.search');
if (root) init();

function init() {
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const say = root.querySelector('.readout'), next = root.querySelector('#next'), alt = root.querySelector('#alt');
  const list = root.querySelector('.rounds'), listBox = root.querySelector('#rounds-box');
  const radios = [...root.querySelectorAll('input[name=step]')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const N = 240, KEEP = 48, TOP = 5, HIGH = 0.62;
  const MEANS = [0.30, 0.38, 0.46, 0.53, 0.59, 0.64]; // the generator improves a little each round
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bell = () => (rnd() + rnd() + rnd() + rnd() - 2) / 2;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const fold = x => { x = Math.abs(x); return x > 0.98 ? 1.96 - x : Math.max(0.01, x); }; // keeps scores between 0 and 1 without piling up at the ends

  let round = 0, step = 0, dots = [], kept = new Set(), top = [], counts = [], w = 0, h = 0, far, near;

  function generate() {
    dots = Array.from({ length: N }, () => {
      const truth = fold(MEANS[round] + bell() * 0.5);
      return { truth, guess: fold(truth + bell() * 0.4), sim: fold(truth + bell() * 0.1), sx: rnd(), sy: rnd(), x: 0, y: 0, r: 0, a: 0, t: -1, fresh: true };
    });
    kept = new Set(dots.slice().sort((a, b) => b.guess - a.guess).slice(0, KEEP));
    top = [...kept].sort((a, b) => b.sim - a.sim).slice(0, TOP).sort((a, b) => a.truth - b.truth);
  }

  /* where every dot should be for the current step */
  function aim() {
    if (!w) return;
    const R = clamp(w / 110, 3.2, 7), pitch = 2 * R + 1.5, bins = Math.max(8, Math.floor((w - 2 * R) / pitch));
    const left = (w - bins * pitch) / 2 + pitch / 2, fill = new Array(bins).fill(0);
    const stack = (d, key) => { const b = Math.min(bins - 1, Math.floor(d[key] * bins)); d.tx = left + b * pitch; d.ty = h - R - 3 - fill[b]++ * pitch; d.tt = d[key]; };
    for (const d of dots) { d.tr = R; d.ta = 1; d.ring = false; }
    if (step === 0) for (const d of dots) { d.tx = R + d.sx * (w - 2 * R); d.ty = R + d.sy * (h - 2 * R); d.tt = -1; }
    else {
      const out = dots.filter(d => !kept.has(d)), isTop = new Set(top);
      if (step === 1) dots.forEach(d => stack(d, 'guess'));
      else {
        out.forEach(d => { stack(d, 'guess'); d.ta = step === 2 ? 0.2 : 0.12; });
        [...kept].filter(d => step === 2 || !isTop.has(d)).forEach(d => { stack(d, 'sim'); if (step === 3) d.ta = 0.28; });
      }
      if (step === 3) {
        const big = R * 2.3; let x = 0;
        top.forEach(d => { x = Math.max(big + 2 + d.truth * (w - 2 * big - 4), x + 2 * big + 3); d.tx = x; d.ty = h * 0.3; d.tr = big; d.tt = d.truth; d.ring = true; });
        const over = x + big + 2 - w;
        if (over > 0) top.forEach(d => { d.tx -= over; });
      }
    }
    for (const d of dots) if (d.fresh) { d.x = d.tx; d.y = d.ty; d.r = d.tr; d.fresh = false; }
  }

  const paint = () => { far = color('--fig-far', canvas); near = color('--fig-near', canvas); };
  function draw() {
    if (!w) return;
    if (!far) paint();
    ctx.clearRect(0, 0, w, h);
    for (const pass of [0, 1]) for (const d of dots) {
      if (d.ring !== !!pass) continue;
      ctx.globalAlpha = clamp(d.a, 0, 1);
      ctx.fillStyle = d.t < 0 ? near : glow(far, d.t);
      ctx.beginPath(); ctx.arc(d.x, d.y, Math.max(0.5, d.r), 0, 7); ctx.fill();
      if (d.ring && d.r > d.tr * 0.8) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }
  function ease(dt) {
    const f = calm.matches ? 1 : 1 - Math.exp(-dt * 6);
    let moving = false;
    for (const d of dots) {
      const before = d.x + d.y + d.r * 9 + d.a * 50 + d.t * 50;
      d.x += (d.tx - d.x) * f; d.y += (d.ty - d.y) * f; d.r += (d.tr - d.r) * f; d.a += (d.ta - d.a) * f; d.t += (d.tt - d.t) * f;
      moving ||= Math.abs(before - (d.x + d.y + d.r * 9 + d.a * 50 + d.t * 50)) > 1e-3;
    }
    if (moving) draw();
  }

  function show() {
    const last = round === MEANS.length - 1;
    if (step >= 1 && counts[round] == null) counts[round] = dots.filter(d => d.guess > HIGH).length;
    radios.forEach((r, i) => { r.checked = i === step; });
    say.innerHTML = [
      `<b>Round ${round + 1}.</b> A diffusion model proposes ${N} new crystals. I build on MatterGen and MatInvent, two open-source projects. Nothing is scored yet.`,
      `<b>${counts[round]} of ${N} score high.</b> A fast neural network, ALIGNN, scores every proposal. Further right and brighter is better. These scores are the reward that teaches the generator.`,
      `<b>The best ${KEEP} get a physics simulation.</b> Forces come from a machine-learned model, NequIP, and heat flow from phono3py. Some slide back, because the first score was rough.`,
      `<b>Only the top ${TOP} reach the slowest, most trusted check.</b> Density functional theory solves for the electrons directly.`,
    ][step];
    next.textContent = ['Score them', last ? 'Check the best ones' : 'Reward the model and go again', `Verify the top ${TOP}`, 'Start over'][step];
    alt.hidden = step !== 1 || last;
    listBox.hidden = !counts.length;
    list.innerHTML = counts.map((c, i) => `<li><span>Round ${i + 1}</span><i style="--w:${Math.min(100, c / N * 200)}"></i><b>${c}</b></li>`).join('');
    aim(); draw();
  }
  function go(to) { step = to; show(); }
  function again(reset) {
    if (reset) { round = 0; counts = []; seed = 11; } else round++;
    generate(); go(0);
  }

  next.addEventListener('click', () => {
    if (step === 0) go(1);
    else if (step === 1) round === MEANS.length - 1 ? go(2) : again(false);
    else if (step === 2) go(3);
    else again(true);
  });
  alt.addEventListener('click', () => go(2));
  radios.forEach((r, i) => r.addEventListener('change', () => go(i)));

  generate(); show();
  watch(canvas, (cw, ch, ratio) => { w = cw; h = ch; ctx.setTransform(ratio, 0, 0, ratio, 0, 0); aim(); draw(); }, ease, () => { paint(); draw(); });
}
