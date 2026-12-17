/* Shared helpers, and the 3D structures on the research page
   (drawn on an ordinary 2D canvas, so they work everywhere). */

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* reads a color variable from site.css, as seen from an element */
export const color = (name, el = document.documentElement) => getComputedStyle(el).getPropertyValue(name).trim();

/* colors as [r, g, b]; inputs are #rrggbb */
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const lerp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const css = c => `rgb(${c.map(Math.round).join(',')})`;
export const mix = (a, b, t) => css(lerp(rgb(a), rgb(b), t));
/* heat scale: the base color, then orange, then pale yellow */
const ORANGE = [255, 138, 31], PALE = [255, 243, 196];
const heated = (base, t) => (t <= 0 ? base : t < 0.5 ? lerp(base, ORANGE, t * 2) : lerp(ORANGE, PALE, Math.min(1, t * 2 - 1)));
export const glow = (hex, t) => css(heated(rgb(hex), t));

/* Sizes the canvas, animates only while it is on screen, repaints when the color
   scheme changes, and calls seen() the first time the canvas scrolls into view. */
export function watch(canvas, resize, tick, recolor, seen) {
  new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    resize(w, h, ratio);
  }).observe(canvas);
  let raf = 0, last = 0, visible = false;
  const loop = t => { raf = requestAnimationFrame(loop); tick(Math.min((t - last) / 1000, 0.05), t / 1000); last = t; };
  const run = () => {
    const go = visible && !document.hidden;
    if (go && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting; run();
    if (visible && seen) { seen(); seen = null; }
  }, { threshold: 0.35 }).observe(canvas);
  document.addEventListener('visibilitychange', run);
  const again = () => setTimeout(recolor, 60);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', again);
  new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}

/* ---------- the structures ---------- */
function link(points, length) {
  const bonds = [], l2 = length * length;
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
    const d = points[i].reduce((s, x, c) => s + (x - points[j][c]) ** 2, 0);
    if (Math.abs(d - l2) < 0.02 * l2) bonds.push([i, j]);
  }
  return bonds;
}

const shapes = {
  /* three honeycomb layers, stacked the way graphite is */
  sheets() {
    const points = [], gap = 2.3;
    for (let layer = -1; layer <= 1; layer++) {
      const shift = layer === 0 ? 1 : 0;
      for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) for (const s of [0, 1]) {
        const x = Math.sqrt(3) * (i + j / 2), z = 1.5 * j + s + shift - 0.5;
        if (Math.hypot(x, z) < 4.4) points.push([x, layer * gap, z]);
      }
    }
    const weak = []; // faint links between atoms that sit directly above each other
    for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
      const a = points[i], b = points[j];
      if (Math.abs(Math.abs(a[1] - b[1]) - gap) < 0.01 && Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.05) weak.push([i, j]);
    }
    return { points, bonds: link(points, 1), weak, dot: 0.15, rod: 0.06, tilt: 0.42, size: 4.9 };
  },
  /* a diamond-like network: every atom bonded in four directions */
  framework() {
    const points = [], a = 2.31;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++)
      for (const b of [[0, 0, 0], [0, .5, .5], [.5, 0, .5], [.5, .5, 0]]) for (const s of [0, .25]) {
        const p = [i + b[0] + s, j + b[1] + s, k + b[2] + s].map(x => (x - 0.125) * a);
        if (Math.max(...p.map(Math.abs)) < 2.75) points.push(p);
      }
    return { points, bonds: link(points, 1), weak: [], dot: 0.15, rod: 0.06, tilt: 0.36, size: 4.5 };
  },
  octet() {
    const points = [];
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) for (let k = 0; k <= 4; k++)
      if ((i + j + k) % 2 === 0) points.push([i - 2, j - 2, k - 2]);
    return { points, bonds: link(points, Math.SQRT2), weak: [], dot: 0.07, rod: 0.07, tilt: 0.42, size: 3.35 };
  },
  cubic() {
    const points = [];
    for (let i = 0; i <= 3; i++) for (let j = 0; j <= 3; j++) for (let k = 0; k <= 3; k++) points.push([(i - 1.5) * 1.3, (j - 1.5) * 1.3, (k - 1.5) * 1.3]);
    return { points, bonds: link(points, 1.3), weak: [], dot: 0.07, rod: 0.07, tilt: 0.42, size: 3.35 };
  },
};

/* A structure you can turn. With { tap: true }, tapping an atom heats it and the
   heat then flows along the bonds: fast along solid bonds, slowly across dashed ones. */
export function structure(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  let s, T, at = [], yaw = 0.55, tilt = 0.4, w = 0, h = 0, far, near, hot = false, lastWarm = -1;

  function load(kind) {
    s = shapes[kind]();
    tilt = s.tilt; T = new Float32Array(s.points.length); hot = false;
    report(); draw();
  }
  const paint = () => { far = rgb(color('--fig-far', canvas)); near = rgb(color('--fig-near', canvas)); };
  const shown = t => Math.min(1, Math.sqrt(t) * 0.95);

  function draw() {
    if (!w || !s) return;
    if (!far) paint();
    const scale = Math.min(w, h) / 2 / s.size;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
    at = s.points.map(([x, y, z]) => {
      const a = x * cy + z * sy, b = z * cy - x * sy, d = y * st + b * ct, p = 1 + d * 0.035;
      return [w / 2 + a * scale * p, h / 2 - (y * ct - b * st) * scale * p, d, p];
    });
    const base = d => lerp(far, near, Math.max(0.15, Math.min(1, 0.6 + d / s.size * 0.62)));
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    if (s.weak.length) {
      ctx.setLineDash([2, 5]); ctx.lineWidth = 1.5; ctx.strokeStyle = css(lerp(far, near, 0.35));
      ctx.beginPath();
      for (const [i, j] of s.weak) { ctx.moveTo(at[i][0], at[i][1]); ctx.lineTo(at[j][0], at[j][1]); }
      ctx.stroke(); ctx.setLineDash([]);
    }
    const items = [];
    s.bonds.forEach(([i, j]) => items.push([(at[i][2] + at[j][2]) / 2, i, j]));
    at.forEach((p, i) => items.push([p[2] + 0.02, i, -1]));
    items.sort((a, b) => a[0] - b[0]);
    for (const [d, i, j] of items) {
      if (j >= 0) {
        ctx.strokeStyle = css(heated(base(d), shown((T[i] + T[j]) / 2))); ctx.lineWidth = s.rod * 2 * scale * (1 + d * 0.035);
        ctx.beginPath(); ctx.moveTo(at[i][0], at[i][1]); ctx.lineTo(at[j][0], at[j][1]); ctx.stroke();
      } else {
        const t = shown(T[i]);
        ctx.fillStyle = css(heated(base(d), t));
        ctx.beginPath(); ctx.arc(at[i][0], at[i][1], s.dot * scale * at[i][3] * (1 + 0.45 * t), 0, 7); ctx.fill();
      }
    }
  }

  function flow(dt) {
    for (let n = 0; n < 2; n++) {
      const a = dt / 2 * 7, next = Float32Array.from(T);
      for (const [i, j] of s.bonds) { const q = a * (T[j] - T[i]); next[i] += q; next[j] -= q; }
      for (const [i, j] of s.weak) { const q = a * 0.012 * (T[j] - T[i]); next[i] += q; next[j] -= q; }
      const cool = 1 - 0.15 * dt / 2;
      for (let i = 0; i < T.length; i++) T[i] = next[i] * cool;
    }
    hot = T.reduce((x, y) => x + y, 0) > 0.05;
    if (!hot) T.fill(0);
    report();
  }
  function report() {
    const warm = T.reduce((n, t) => n + (t > 0.04), 0);
    if (warm !== lastWarm) { lastWarm = warm; opts.onHeat?.(warm, T.length); }
  }
  function heat(i) { T[i] += 12; hot = true; report(); draw(); }
  function pick(x, y) {
    let best = -1, score = 34;
    at.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y) - p[2] * 2; if (d < score) { score = d; best = i; } });
    return best;
  }

  let grip = null;
  canvas.addEventListener('pointerdown', e => { grip = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, moved: false }; });
  addEventListener('pointermove', e => {
    if (!grip) return;
    if (Math.hypot(e.clientX - grip.x, e.clientY - grip.y) > 7) grip.moved = true;
    if (grip.moved) {
      yaw += (e.clientX - grip.px) * 0.009; tilt = Math.max(-1.3, Math.min(1.3, tilt + (e.clientY - grip.py) * 0.006));
      draw();
    }
    grip.px = e.clientX; grip.py = e.clientY;
  });
  addEventListener('pointerup', e => {
    if (grip && !grip.moved && opts.tap) {
      const r = canvas.getBoundingClientRect(), i = pick(e.clientX - r.left, e.clientY - r.top);
      if (i >= 0) heat(i);
    }
    grip = null;
  });
  addEventListener('pointercancel', () => { grip = null; });

  watch(canvas,
    (cw, ch, ratio) => { w = cw; h = ch; ctx.setTransform(ratio, 0, 0, ratio, 0, 0); draw(); },
    dt => {
      if (hot) flow(dt);
      if (!grip && !calm.matches) yaw += dt * 0.12;
      if (hot || !calm.matches) draw();
    },
    () => { paint(); draw(); },
    opts.seen);

  return {
    load,
    set(change) { Object.assign(s, change); draw(); },
    heatMiddle() { // the atom nearest the center
      let best = 0, d = Infinity;
      s.points.forEach((p, i) => { const r = Math.hypot(...p); if (r < d) { d = r; best = i; } });
      heat(best);
    },
  };
}

/* ---------- carbon nitrides: sheets against a framework ---------- */
const nitride = document.querySelector('#nitride');
if (nitride) {
  const count = document.querySelector('#nitride-count'), say = document.querySelector('#nitride-say');
  const LINES = {
    sheets: 'In sheets, heat races along the layer you touched and only leaks slowly into the others.',
    framework: 'In a framework, bonds run in every direction, so heat spreads through the whole crystal.',
  };
  const view = structure(nitride, {
    tap: true,
    onHeat: (warm, all) => { count.textContent = `Warm atoms: ${warm} of ${all}.`; },
    seen: () => { if (!calm.matches) setTimeout(() => view.heatMiddle(), 400); },
  });
  const use = kind => { view.load(kind); say.textContent = LINES[kind]; };
  document.querySelectorAll('input[name=nitride]').forEach(r => r.addEventListener('change', () => { use(r.value); if (!calm.matches) setTimeout(() => view.heatMiddle(), 350); }));
  document.querySelector('#nitride-heat').addEventListener('click', () => view.heatMiddle());
  use('sheets');
}

/* ---------- truss lattices ----------
   Thin-strut estimates for pin-jointed lattices with cubic symmetry.
   rho = share of the volume that is material, r/l = strut radius / strut length.
     octet truss:   rho = 6*sqrt(2)*pi*(r/l)^2   E/Es = rho/9   G/Es = rho/12
     simple cubic:  rho = 3*pi*(r/l)^2           E/Es = rho/3   G = 0 (struts bend instead)
     both:          conductivity k/ks = rho/3
   Shear is shown against the solid's shear stiffness, Gs = Es/2.6 (Poisson's ratio 0.3). */
const truss = document.querySelector('#truss');
if (truss) {
  const slider = document.querySelector('#amount'), label = document.querySelector('#amount-value');
  const meters = document.querySelector('#truss-meters'), say = document.querySelector('#truss-say');
  const view = structure(truss);
  const pct = x => (x * 100 < 10 ? (x * 100).toFixed(1) : Math.round(x * 100)) + '%';
  let shownKind;
  const set = () => {
    const kind = document.querySelector('input[name=lattice]:checked').value, octet = kind === 'octet', rho = slider.value / 1000;
    if (kind !== shownKind) { view.load(kind); shownKind = kind; }
    const ratio = Math.sqrt(rho / ((octet ? 6 * Math.SQRT2 : 3) * Math.PI)), rod = ratio * (octet ? Math.SQRT2 : 1.3);
    view.set({ rod, dot: rod });
    const rows = [['Heat conduction', rho / 3], ['Stiffness, pushed along an edge', octet ? rho / 9 : rho / 3], ['Stiffness, sheared', octet ? rho / 12 * 2.6 : 0]];
    meters.innerHTML = rows.map(([name, v]) => `<div><dt>${name}</dt><dd>${v ? pct(v) : 'almost none'}</dd><i style="--w:${v / 0.07 * 100}"></i></div>`).join('');
    label.textContent = pct(rho) + ' of the volume';
    slider.setAttribute('aria-valuetext', label.textContent);
    say.innerHTML = octet
      ? '<b>The octet truss resists every kind of load.</b> Its diagonal struts stretch instead of bending.'
      : '<b>Same material, same heat flow, three times stiffer along an edge.</b> But it folds when sheared, because nothing braces the squares.';
  };
  slider.addEventListener('input', set);
  document.querySelectorAll('input[name=lattice]').forEach(r => r.addEventListener('change', set));
  set();
}
