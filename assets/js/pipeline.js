/* The training-loop demo on the research page.
   The histogram is the real training data: 3,149 crystals with computed thermal conductivity.
   The training run is an illustration that follows simple rules (all in log10 of W/m·K):
   - the generator's proposals spread around a centre that moves up each round;
   - with a cap, the reward stops rising at the cap, so the centre settles there, and the cap
     is raised once the centre has reached it for two rounds in a row;
   - without a cap, the centre keeps climbing;
   - predictions run a little high everywhere, and past about 400 W/m·K the highest ones are
     mostly the predictor's mistakes, so the checked value falls as the prediction rises;
   - without the KL penalty the spread narrows round by round (less variety), and the predictor
     overrates the one family the generator narrows to. */

import { watch } from './figures.js';

const root = document.querySelector('.search');

const DATA = [[0, 1.699, 3030], [1.699, 2, 69], [2, 2.301, 28], [2.301, 2.602, 11], [2.602, 2.903, 6], [2.903, 3.204, 4], [3.204, 3.505, 1]];
const CAPS = [200, 300, 400].map(Math.log10), HONEST = Math.log10(400), R = 30, SHOW = 24;
const LO = 0, HI = 4;                                   // axis: 1 to 10,000 W/m·K

function script(cap, kl) {
  let P = 0.55, S = 0.34, level = 0, held = 0;
  const rounds = [];
  for (let r = 0; r < R; r++) {
    const c = cap ? CAPS[level] : null;
    const narrow = kl ? 0 : Math.min(1, r / 14);
    let T = P <= HONEST ? P - 0.1 : HONEST - 0.1 - 0.6 * (P - HONEST);
    T -= 0.35 * narrow;
    rounds.push({ P, S, T, cap: c, raised: false });
    // move for the next round
    const speed = kl ? 1 : 1.15;
    if (cap) P += Math.max(0, Math.min(0.19 * speed, (c + 0.05 - P) * 0.5));
    else P += P < 2.2 ? 0.19 * speed : kl ? 0.07 : 0.11;
    S = kl ? 0.34 : Math.max(0.06, S * 0.9);
    if (cap) {
      held = P >= c - 0.03 ? held + 1 : 0;
      if (held >= 2 && level < CAPS.length - 1) { level++; held = 0; }
    }
  }
  return rounds;
}

function init() {
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const say = root.querySelector('.readout'), play = root.querySelector('#train'), again = root.querySelector('#train-again');
  const outCap = root.querySelector('#rl-cap'), outPred = root.querySelector('#rl-pred'), outReal = root.querySelector('#rl-real');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let cap = true, kl = true, rounds = script(cap, kl), dots = [], shown = 0, playing = false, clock = 0, w = 0, h = 0, L = {};
  const fmt = v => { const k = 10 ** v; return k >= 1000 ? Math.round(k / 100) * 100 : k >= 100 ? Math.round(k / 10) * 10 : k >= 10 ? Math.round(k) : k.toFixed(1); };
  const num = v => Number(fmt(v)).toLocaleString('en-US');

  function sow() {   // the proposals drawn for each round, from a fixed seed
    let s = 3;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const z = () => { let u = 0, v = 0; while (!u) u = rnd(); v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * v); };
    dots = rounds.map(r => Array.from({ length: SHOW }, () => ({ v: r.P + r.S * z(), j: rnd() - 0.5 })));
  }

  function layout() {
    const hist = Math.round(Math.min(120, Math.max(56, w * 0.17))), gut = w < 420 ? 36 : 42;
    L = { top: 26, bottom: h - 26, hl: 4, hr: 4 + hist, pl: 4 + hist + gut, pr: w - 6 };
  }
  const Y = v => L.bottom - (Math.max(LO, Math.min(HI, v)) - LO) / (HI - LO) * (L.bottom - L.top);
  const X = r => L.pl + (r + 0.5) / R * (L.pr - L.pl);

  function draw(grow = 1) {
    if (!w) return;
    ctx.clearRect(0, 0, w, h);
    const font = (wt, px) => `${wt} ${px}px "Mona Sans", system-ui, sans-serif`;
    // the region where predictions are almost always too high
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(L.pl, L.top, L.pr - L.pl, Y(3) - L.top);
    // grid and labels
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = font(500, 11); ctx.textAlign = 'center';
    for (let e = 0; e <= 4; e++) {
      const y = Math.round(Y(e)) + 0.5;
      ctx.beginPath(); ctx.moveTo(L.pl, y); ctx.lineTo(L.pr, y); ctx.stroke();
      ctx.fillText((10 ** e).toLocaleString('en-US'), (L.hr + L.pl) / 2, y + 4);
    }
    ctx.textAlign = 'left'; ctx.font = font(600, 12); ctx.fillStyle = '#fff';
    ctx.fillText('Training data', L.hl, 14);
    ctx.fillText(w < 500 ? 'Proposals by round' : 'Proposals, round by round', L.pl, 14);
    ctx.font = font(500, 11); ctx.fillStyle = 'rgba(255,255,255,0.75)';
    if (L.pr - L.pl > 320) ctx.fillText('Over 1,000: almost always an overestimate', L.pl + 6, Y(3) - 6);
    ctx.textAlign = 'right';
    ctx.fillText('W/m·K', L.pr, 14);
    ctx.textAlign = 'center';
    for (const r of [1, 10, 20, 30]) ctx.fillText(r === 1 ? 'Round 1' : r, X(r - 1), h - 8);
    // the training data: bars grow left from the axis, labelled with counts
    const span = L.hr - L.hl;
    for (const [a, b, n] of DATA) {
      const y0 = Y(b) + 1, y1 = Y(a) - 1, len = Math.max(2, n / 3030 * span);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(L.hr - len, y0, len, Math.max(1, y1 - y0));
      ctx.font = font(650, 11);
      if (len > 40) { ctx.fillStyle = '#241659'; ctx.textAlign = 'left'; ctx.fillText(n.toLocaleString('en-US'), L.hr - len + 5, (y0 + y1) / 2 + 4); }
      else { ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText(n, L.hr - len - 4, (y0 + y1) / 2 + 4); }
    }
    // proposals, then the cap, then the checked line
    const pitch = (L.pr - L.pl) / R, rad = Math.max(1.7, Math.min(3.2, pitch * 0.2)), many = w < 500 ? 14 : SHOW;
    for (let r = 0; r < shown; r++) {
      const k = r === shown - 1 ? grow : 1, c = rounds[r].cap;
      for (const d of dots[r].slice(0, many)) {
        const x = X(r) + d.j * pitch * 0.55, y = Y(d.v), over = c != null && d.v > c;
        ctx.globalAlpha = 0.85 * k;
        if (d.v > HI) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x, L.top - 1); ctx.lineTo(x - 3, L.top + 5); ctx.lineTo(x + 3, L.top + 5); ctx.fill(); continue; }
        ctx.beginPath(); ctx.arc(x, y, rad * (0.4 + 0.6 * k), 0, 7);
        if (over) { ctx.strokeStyle = '#d9d1fa'; ctx.lineWidth = 1.2; ctx.stroke(); }
        else { ctx.fillStyle = '#d9d1fa'; ctx.fill(); }
      }
    }
    ctx.globalAlpha = 1;
    if (cap && shown) {
      ctx.strokeStyle = '#ffc53a'; ctx.lineWidth = 2.5; ctx.beginPath();
      for (let r = 0; r < shown; r++) { const y = Y(rounds[r].cap), x0 = L.pl + r / R * (L.pr - L.pl), x1 = x0 + pitch; r ? ctx.lineTo(x0, y) : ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
      ctx.stroke();
      const last = rounds[shown - 1];
      let from = shown - 1; while (from > 0 && rounds[from - 1].cap === last.cap) from--;
      ctx.fillStyle = '#ffc53a'; ctx.font = font(650, 12); ctx.textAlign = 'left';
      ctx.fillText(`Cap ${num(last.cap)}`, Math.min(L.pl + from * pitch + 2, L.pr - 52), Y(last.cap) - 6);
    }
    if (shown) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath();
      for (let r = 0; r < shown; r++) { const x = X(r), y = Y(rounds[r].T); r ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
      const r = shown - 1; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#241659'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X(r), Y(rounds[r].T), 4.5, 0, 7); ctx.fill(); ctx.stroke();
    }
  }

  function words() {
    const n = shown, r = rounds[n - 1];
    if (!n) return '<b>Press Train to run 30 rounds.</b> Each column will be one round of proposals, placed by the conductivity the predictor gives them.';
    const narrow = !kl && n > 8 ? ' Without the KL penalty, the proposals also narrow to one family of crystals, which the predictor happens to overrate.' : '';
    if (n === R) {
      const p = num(r.P), t = num(r.T);
      if (cap && kl) return `<b>Done. Predictions settled around ${p} W/m·K and the checked values around ${t}.</b> The generator was never paid for predictions it couldn't back up, and the KL penalty kept it close to what it learned from real crystals.`;
      if (cap) return `<b>Done. Predictions reach ${p} W/m·K, but the checked values sit near ${t}.</b> The cap held the predictions in check, but without the KL penalty the generator narrowed to one family that the predictor overrates.`;
      if (kl) return `<b>Done. Predictions reached about ${p} W/m·K, while the checked values fell to about ${t}.</b> With no cap, the generator learned to produce what fools the predictor. The KL penalty only slowed it down.`;
      return `<b>Done. Predictions ran off the top of the chart, past 10,000 W/m·K, while the checked values fell to about ${t}.</b> With neither the cap nor the KL penalty, the generator forgot what a sensible crystal looks like.`;
    }
    if (n === 1) return '<b>Round 1. The generator starts out like the data it learned from:</b> most proposals are poor heat conductors.';
    if (cap) {
      const prev = rounds[n - 2];
      if (r.cap > prev.cap) return `<b>Round ${n}. Proposals reliably reach ${num(prev.cap)} W/m·K, so the cap moves up to ${num(r.cap)}.</b>${narrow}`;
      if (r.P >= r.cap - 0.05) return `<b>Round ${n}. Most proposals now reach the cap.</b> Anything predicted above it, the hollow dots, earns the same reward, so there is nothing to gain from the predictor's overestimates.${narrow}`;
      return `<b>Round ${n}. The reward rises with the predicted conductivity, up to the cap at ${num(r.cap)} W/m·K.</b> The generator moves toward better conductors.${narrow}`;
    }
    if (r.P > HONEST) return `<b>Round ${n}. With no cap, a higher prediction always earns more.</b> Past about 400 W/m·K the highest predictions are mostly the predictor's mistakes, so the checked values fall while the predictions climb.${narrow}`;
    return `<b>Round ${n}. The reward rises with the predicted conductivity, with no limit.</b> So far the generator is moving toward better conductors.${narrow}`;
  }
  function stats() {
    const r = shown ? rounds[shown - 1] : null;
    outCap.textContent = !cap ? 'None' : r ? num(r.cap) : num(CAPS[0]);
    outPred.textContent = r ? num(r.P) : '–';
    outReal.textContent = r ? num(r.T) : '–';
    play.textContent = playing ? 'Pause' : shown === R ? 'Train again' : shown ? 'Keep training' : 'Train';
  }
  let said = '';
  function update() {
    const text = words();
    if (text !== said) { said = text; say.innerHTML = text; }
    stats();
  }
  function restart(go) {
    root.classList.toggle('nocap', !cap);
    rounds = script(cap, kl); sow(); shown = 0; clock = 0; playing = false;
    if (go) start(); else { update(); draw(); }
  }
  function start() {
    if (shown === R) { shown = 0; }
    if (calm.matches) { shown = R; playing = false; update(); draw(); return; }
    playing = true; clock = 0.6; update();
  }

  play.addEventListener('click', () => { if (playing) { playing = false; update(); } else start(); });
  again.addEventListener('click', () => restart(true));
  root.querySelectorAll('input[name=rl-cap]').forEach(r => r.addEventListener('change', () => { cap = r.value === 'on'; restart(true); }));
  root.querySelectorAll('input[name=rl-kl]').forEach(r => r.addEventListener('change', () => { kl = r.value === 'on'; restart(true); }));

  sow(); update();
  watch(canvas, (cw, ch, ratio) => { w = cw; h = ch; ctx.setTransform(ratio, 0, 0, ratio, 0, 0); layout(); draw(); },
    dt => {
      if (!playing) return;
      clock += dt;
      if (clock >= 0.6) {
        clock = 0;
        if (shown < R) { shown++; update(); }
        if (shown === R) { playing = false; update(); }
      }
      draw(Math.min(1, clock / 0.35 + (shown === R && !playing ? 1 : 0)));
    }, () => draw(), () => { if (!shown && !playing) start(); });
}

if (root) init();
