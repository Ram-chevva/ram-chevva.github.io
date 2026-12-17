/* Measured thermal conductivity of well-known crystals.
   Conductivity and Debye temperature: experimental values compiled in
   Toher et al., Phys. Rev. B 90, 174107 (2014), except
   diamond (about 2,000: MRS Bulletin 43, 727 (2018)) and
   boron arsenide (1,300: Kang et al., Science 361, 575 (2018)). */

const A = { B: 10.81, C: 12.011, N: 14.007, O: 15.999, F: 18.998, Li: 6.94, Be: 9.012, Na: 22.99, Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, K: 39.098, Ca: 40.078, Zn: 65.38, Ga: 69.723, Ge: 72.63, As: 74.922, Se: 78.971, Sr: 87.62, Cd: 112.414, In: 114.818, Sb: 121.76, Te: 127.6, Ba: 137.327, Pb: 207.2 };
// name, formula, elements, conductivity (W/m·K), Debye temperature (K), family
const DATA = [
  ['Diamond', 'C', 'C', 2000, 1450, 0], ['Boron arsenide', 'BAs', 'B As', 1300, null, 0], ['Cubic boron nitride', 'BN', 'B N', 760, 1200, 0],
  ['Boron phosphide', 'BP', 'B P', 350, 670, 0], ['Silicon', 'Si', 'Si', 166, 395, 0], ['Gallium phosphide', 'GaP', 'Ga P', 100, 275, 0],
  ['Indium phosphide', 'InP', 'In P', 93, 220, 0], ['Aluminum phosphide', 'AlP', 'Al P', 90, 381, 0], ['Germanium', 'Ge', 'Ge', 65, 235, 0],
  ['Gallium arsenide', 'GaAs', 'Ga As', 45, 220, 0], ['Gallium antimonide', 'GaSb', 'Ga Sb', 40, 165, 0], ['Indium arsenide', 'InAs', 'In As', 30, 165, 0],
  ['Zinc sulfide', 'ZnS', 'Zn S', 27, 230, 0], ['Indium antimonide', 'InSb', 'In Sb', 20, 135, 0], ['Zinc selenide', 'ZnSe', 'Zn Se', 19, 190, 0],
  ['Zinc telluride', 'ZnTe', 'Zn Te', 18, 155, 0], ['Cadmium telluride', 'CdTe', 'Cd Te', 7.5, 120, 0],
  ['Silicon carbide', 'SiC', 'Si C', 490, 740, 1], ['Beryllium oxide', 'BeO', 'Be O', 370, 809, 1], ['Aluminum nitride', 'AlN', 'Al N', 350, 620, 1], ['Gallium nitride', 'GaN', 'Ga N', 210, 390, 1],
  ['Magnesium oxide', 'MgO', 'Mg O', 60, 600, 2], ['Calcium oxide', 'CaO', 'Ca O', 27, 450, 2], ['Sodium fluoride', 'NaF', 'Na F', 18.4, 395, 2], ['Lithium fluoride', 'LiF', 'Li F', 17.6, 500, 2],
  ['Strontium oxide', 'SrO', 'Sr O', 12, 270, 2], ['Table salt', 'NaCl', 'Na Cl', 7.1, 220, 2], ['Potassium chloride', 'KCl', 'K Cl', 7.1, 172, 2],
  ['Lead sulfide', 'PbS', 'Pb S', 2.9, 115, 2], ['Lead telluride', 'PbTe', 'Pb Te', 2.5, 105, 2], ['Barium oxide', 'BaO', 'Ba O', 2.3, 183, 2], ['Lead selenide', 'PbSe', 'Pb Se', 2, 100, 2],
].map(([name, f, el, k, debye, fam]) => { const m = el.split(' ').map(e => A[e]); return { name, f, k, debye, fam, mass: m.reduce((a, b) => a + b) / m.length }; });

const FAMILY = [['Diamond type', '--s1'], ['Wurtzite type', '--s2'], ['Rock-salt type', '--s3']];
const LABEL = new Set(['C', 'BAs', 'BN', 'SiC', 'Si', 'GaN', 'Ge', 'MgO', 'LiF', 'NaCl', 'CdTe', 'PbTe']);
const shape = [
  'M8,0A8,8 0 1 1 -8,0A8,8 0 1 1 8,0Z',
  'M0,-9.5L9,6.5L-9,6.5Z',
  'M-7,-7H7V7H-7Z',
];
const num = n => n.toLocaleString('en-US');

const root = document.querySelector('.kappa'), svg = root.querySelector('svg'), read = root.querySelector('.read');
const NS = 'http://www.w3.org/2000/svg';
let axis = 'mass', on = DATA[0];
const hidden = new Set();

const grid = document.createElementNS(NS, 'g'), layer = document.createElementNS(NS, 'g');
svg.append(grid, layer);
const spots = []; // where each point sits now, or null when it is hidden
const nodes = DATA.map(d => {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'pt');
  g.innerHTML = `<path class="dot" d="${shape[d.fam]}" fill="var(${FAMILY[d.fam][1]})"/><text class="name" y="4" x="14"></text>`;
  layer.append(g);
  return g;
});

function draw() {
  const W = svg.clientWidth, H = svg.clientHeight;
  if (!W) return;
  const em = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16; // text grows on large monitors
  const P = { l: 46 * em, r: 16, t: 30 * em, b: 46 * em };
  const [lo, hi, ticks] = axis === 'mass' ? [9, 190, [10, 20, 50, 100]] : [85, 1650, [100, 200, 500, 1000]];
  const X = v => P.l + Math.log(v / lo) / Math.log(hi / lo) * (W - P.l - P.r);
  const Y = v => H - P.b - Math.log(v / 1.3) / Math.log(3600 / 1.3) * (H - P.t - P.b);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  grid.innerHTML = [1, 10, 100, 1000].filter(v => v > 1.3).map(v => `<line class="grid" x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${P.l - 8}" y="${Y(v) + 4}" text-anchor="end">${num(v)}</text>`).join('')
    + `<line class="grid" x1="${P.l}" x2="${W - P.r}" y1="${H - P.b}" y2="${H - P.b}"/>`
    + ticks.map(v => `<text x="${X(v)}" y="${H - P.b + 20 * em}" text-anchor="middle">${num(v)}</text>`).join('')
    + `<text x="0" y="${14 * em}">Thermal conductivity, W/m·K</text>`
    + `<text x="${W - P.r}" y="${H - 6}" text-anchor="end">${axis === 'mass' ? 'Average atomic mass, u' : 'Debye temperature, K'}</text>`;
  DATA.forEach((d, i) => {
    const v = d[axis], gone = hidden.has(d.fam) || v == null, g = nodes[i];
    g.style.transform = `translate(${X(v ?? hi)}px, ${Y(d.k)}px)`;
    g.style.opacity = gone ? 0 : 1;
    spots[i] = gone ? null : [X(v), Y(d.k)];
    const t = g.querySelector('text'), left = X(v ?? hi) > W - 70;
    t.textContent = d === on || LABEL.has(d.f) ? (d.f === 'C' ? 'Diamond' : d.f) : '';
    t.setAttribute('x', left ? -14 : 14); t.setAttribute('text-anchor', left ? 'end' : 'start');
    g.classList.toggle('on', d === on);
  });
  layer.append(nodes[DATA.indexOf(on)]);
  // drop any label that would touch another point or an earlier label
  const taken = [];
  [on, ...DATA.filter(d => d !== on)].forEach(d => {
    const i = DATA.indexOf(d), t = nodes[i].querySelector('text');
    if (!t.textContent || !spots[i]) return;
    const wide = t.getComputedTextLength(), [x, y] = spots[i], x0 = t.getAttribute('text-anchor') === 'end' ? x - 14 - wide : x + 14;
    const hit = spots.some((s, j) => s && j !== i && s[0] > x0 - 8 && s[0] < x0 + wide + 8 && Math.abs(s[1] - y) < 14 * em)
      || taken.some(b => b[0] < x0 + wide && b[1] > x0 && Math.abs(b[2] - y) < 15 * em);
    if (hit && d !== on) t.textContent = ''; else taken.push([x0, x0 + wide, y]);
  });
}
function pick(d) {
  on = d;
  const silicon = d.k / 166;
  const compare = d.f === 'Si' ? 'The reference for most electronics.' : silicon > 1 ? `${silicon < 10 ? silicon.toFixed(1) : Math.round(silicon)} times as much as silicon.` : `That is ${Math.round(silicon * 100)}% of silicon’s value.`;
  read.innerHTML = `<strong>${d.name} (${d.f})</strong><span>${d.f === 'C' ? 'About ' : ''}${num(d.k)} W/m·K. ${compare}</span><span class="quiet">${FAMILY[d.fam][0]}, average atomic mass ${Math.round(d.mass)} u${d.debye ? `, Debye temperature ${num(d.debye)} K` : ''}</span>`;
  draw();
}
/* a tap or hover picks the closest point, so crowded points stay easy to select */
function nearest(e, reach) {
  const r = svg.getBoundingClientRect();
  let best = null, score = reach;
  spots.forEach((s, i) => { const d = s ? Math.hypot(s[0] - e.clientX + r.left, s[1] - e.clientY + r.top) : Infinity; if (d < score) { score = d; best = DATA[i]; } });
  return best;
}
svg.addEventListener('click', e => { const d = nearest(e, 44); if (d) pick(d); });
svg.addEventListener('pointermove', e => { const d = e.pointerType === 'mouse' && nearest(e, 24); if (d && d !== on) pick(d); });
svg.addEventListener('keydown', e => {
  const way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!way) return;
  e.preventDefault();
  const list = DATA.filter(d => !hidden.has(d.fam) && d[axis] != null).sort((a, b) => b.k - a.k);
  pick(list[(list.indexOf(on) + way + list.length) % list.length]);
});
root.querySelectorAll('input[name=axis]').forEach(r => r.addEventListener('change', () => { axis = r.value; if (on[axis] == null) pick(DATA[0]); else draw(); }));
root.querySelectorAll('.checks input').forEach(c => c.addEventListener('change', () => {
  c.checked ? hidden.delete(+c.value) : hidden.add(+c.value);
  if (hidden.has(on.fam)) { const next = DATA.find(d => !hidden.has(d.fam)); if (next) return pick(next); }
  draw();
}));
document.querySelector('#kappa-table').innerHTML = DATA.slice().sort((a, b) => b.k - a.k).map(d => `<tr><td>${d.name} (${d.f})</td><td>${FAMILY[d.fam][0].replace(' type', '')}</td><td class="n">${d.f === 'C' ? '~' : ''}${num(d.k)}</td><td class="n">${d.mass.toFixed(1)}</td><td class="n">${d.debye ? num(d.debye) : ''}</td></tr>`).join('');
pick(on);
new ResizeObserver(draw).observe(svg);
export { DATA };
