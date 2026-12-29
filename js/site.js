// Renders the gallery from data/projects.json. To add a project, add a record there and
// its images in img/full, img/card and img/tile (see README).
const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(k => k != null));
  return n;
};
const ORG = 'https://geog3540.github.io/';
const portfolio = p => p.url || (p.repo ? ORG + p.repo + '/' : null);
const names = p => p.people.map(x => x.name).join(', ');
const personItem = p => {
  const url = portfolio(p);
  return el('li', {}, url ? el('a', { href: url, target: '_blank', rel: 'noopener', textContent: p.name }) : p.name);
};
let all = [], shown = [], current = null, words = new Map();
const picked = new Set(); // selected topics; a project must have all of them

fetch('data/projects.json').then(r => {
  if (!r.ok) throw new Error(r.status);
  return r.json();
}).then(start).catch(e => {
  console.error(e);
  $('#list').append(el('p', { className: 'empty', textContent: 'The project list could not be loaded. Reload the page to try again.' }));
});

function start(d) {
  all = d.projects;
  const years = [...new Set(all.map(p => p.year))].sort();
  drawCloud();
  drawYears(years);
  fill('#year', [...years].reverse());
  fill('#technique', [...new Set(all.flatMap(p => p.technique))].sort());
  all.filter(p => p.featured).sort((a, b) => a.featured - b.featured).forEach(p => $('#f-row').append(card(p, true)));
  drawPeople(d.students);
  d.templates.forEach(t => $('#templates').append(el('li', {}, el('a', { href: t.url, textContent: t.title }))));
  const params = new URLSearchParams(location.search);
  params.getAll('topic').filter(t => all.some(p => p.topics.includes(t))).forEach(t => picked.add(t));
  if (years.includes(+params.get('year'))) $('#year').value = params.get('year');
  draw();
  $('#filters').addEventListener('input', draw);
  $('#filters').addEventListener('submit', e => e.preventDefault());
  $('#filters').addEventListener('reset', () => { picked.clear(); setTimeout(draw); });
  $('#undo').onclick = () => $('#filters').reset();
  addEventListener('hashchange', route);
  route();
}

const cap = s => s[0].toUpperCase() + s.slice(1);
const fill = (sel, values) => values.forEach(v => $(sel).append(new Option(cap(String(v)), v)));
const count = n => n + (n === 1 ? ' map' : ' maps');
const span = ps => { const y = ps.map(p => p.year), a = Math.min(...y), b = Math.max(...y); return a === b ? `in ${a}` : `from ${a} to ${b}`; };

// ---- word cloud ----
function drawCloud() {
  const n = new Map();
  all.forEach(p => p.topics.forEach(t => n.set(t, (n.get(t) || 0) + 1)));
  // the smallest count that keeps the cloud to about 60 words, and never a topic with a single map
  const least = Math.max(2, [...n.values()].sort((a, b) => b - a)[60] + 1 || 2);
  [...n].filter(x => x[1] >= least).sort((a, b) => a[0].localeCompare(b[0])).forEach(([t, c]) => {
    const w = el('button', { type: 'button', className: 'word', textContent: cap(t), ariaLabel: `${cap(t)}, ${count(c)}` });
    w.n = c;
    w.onclick = () => pickTopic(t);
    w.onmouseenter = w.onfocus = () => focusOn({ topic: t });
    w.onmouseleave = w.onblur = () => focusOn(null);
    words.set(t, w);
    $('#cloud').append(w);
  });
  let width = 0;
  const fit = () => { const w = $('#cloud').clientWidth; if (w && w !== width) { width = w; layoutCloud(w); focusOn(null); } };
  fit();
  document.fonts.ready.then(() => { width = 0; fit(); });
  new ResizeObserver(fit).observe($('#cloud'));
  new ResizeObserver(() => raise(true)).observe($('.hero'));
  new IntersectionObserver(([e]) => $('.bar').classList.toggle('past', !e.isIntersecting), { rootMargin: '-60px 0px 0px' }).observe($('h1'));
}

// ---- contours behind the cloud ----
// Each topic is a hill at its word. Its height is the number of projects shown that have the topic,
// so the surface is redrawn whenever the selection changes.
const CELL = 8, LEVELS = [.06, .13, .21, .3, .4, .52, .66, .82, 1];
let heights = [], frame = 0;
function raise(now) {
  const list = [...words], top = Math.max(...list.map(([, w]) => w.n));
  const goal = list.map(([t]) => shown.filter(p => p.topics.includes(t)).length / top);
  const from = heights.length ? heights : goal.map(() => 0);
  const box = $('.hero').getBoundingClientRect(), c = $('#land'), dpr = Math.min(devicePixelRatio || 1, 2);
  c.width = box.width * dpr; c.height = box.height * dpr;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  // two empty cells around the edge keep every contour closed
  const nx = Math.ceil(box.width / CELL) + 5, ny = Math.ceil(box.height / CELL) + 5;
  const bell = (n, mid, spread) => Float32Array.from({ length: n }, (_, i) => i && i < n - 1 ? Math.exp(-((((i - 2) * CELL - mid) / spread) ** 2) / 2) : 0);
  const hills = list.map(([, w]) => {
    const r = w.getBoundingClientRect();
    return [bell(nx, r.left + r.width / 2 - box.left, r.width * .3 + 12), bell(ny, r.top + r.height / 2 - box.top, r.height * .42 + 8)];
  });
  const paint = () => {
    const z = new Float32Array(nx * ny);
    hills.forEach(([hx, hy], k) => {
      for (let j = 0; j < ny; j++) {
        const a = hy[j] * heights[k];
        if (a > .002) for (let i = 0; i < nx; i++) z[j * nx + i] += a * hx[i];
      }
    });
    g.clearRect(0, 0, box.width, box.height);
    LEVELS.forEach((level, k) => {
      const path = contour(z, nx, ny, level), t = k / (LEVELS.length - 1);
      g.fillStyle = `rgb(${9 + 12 * t},${40 + 60 * t},${54 + 62 * t})`;
      g.strokeStyle = `rgba(150,214,222,${.5 + .2 * t})`;
      g.fill(path, 'evenodd');
      g.stroke(path);
    });
  };
  cancelAnimationFrame(frame);
  if (now || matchMedia('(prefers-reduced-motion:reduce)').matches) { heights = goal; paint(); return; }
  const t0 = performance.now();
  const tick = time => {
    const t = Math.min(1, Math.max(0, (time - t0) / 450)), e = 1 - (1 - t) ** 3;
    heights = goal.map((h, k) => from[k] + (h - from[k]) * e);
    paint();
    if (t < 1) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

// Marching squares: walks each cell clockwise and joins the edge where the surface rises above the level to
// the next edge where it falls below, then chains those segments into closed rings.
function contour(z, nx, ny, level) {
  const next = new Map(), at = new Map(), corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = j * nx + i, v = [z[o], z[o + 1], z[o + nx + 1], z[o + nx]];
    const up = v.map(h => h >= level);
    if (up[0] === up[1] && up[1] === up[2] && up[2] === up[3]) continue;
    const key = [2 * o, 2 * (o + 1) + 1, 2 * (o + nx), 2 * o + 1];
    for (let a = 0; a < 4; a++) {
      const b = (a + 1) % 4;
      if (up[a] === up[b]) continue;
      const f = (level - v[a]) / (v[b] - v[a]), p = corners[a], q = corners[b];
      at.set(key[a], [(i - 2 + p[0] + (q[0] - p[0]) * f) * CELL, (j - 2 + p[1] + (q[1] - p[1]) * f) * CELL]);
      if (up[b]) {
        let e = b;
        while (up[(e + 1) % 4]) e = (e + 1) % 4;
        next.set(key[a], key[e]);
      }
    }
  }
  const path = new Path2D();
  while (next.size) {
    let k = next.keys().next().value, first = true;
    while (next.has(k)) {
      path[first ? 'moveTo' : 'lineTo'](...at.get(k));
      first = false;
      const n = next.get(k);
      next.delete(k);
      k = n;
    }
    path.closePath();
  }
  return path;
}

// Places words from the most to the least common along a widening spiral, shrinking the type until the cloud fits.
function layoutCloud(W) {
  const list = [...words.values()].sort((a, b) => b.n - a.n);
  const lo = list.at(-1).n, hi = list[0].n;
  const narrow = W < 640, maxH = narrow ? Infinity : Math.max(270, Math.min(380, innerHeight * .35));
  let small = narrow ? 14 : 17, big = narrow ? 22 : 44, spots, top, bottom;
  for (;;) {
    list.forEach(w => { w.style.fontSize = small + (big - small) * Math.sqrt((w.n - lo) / (hi - lo)) + 'px'; });
    const size = list.map(w => [w.offsetWidth, w.offsetHeight]);
    const ratio = narrow ? 1.3 : W / maxH;
    spots = [];
    for (const [w, h] of size) {
      for (let a = 0; a < 4000; a += .12) {
        const x = W / 2 + Math.cos(a) * a * 1.1 * ratio - w / 2, y = Math.sin(a) * a * 1.1 - h / 2;
        if (x < 0 || x + w > W) continue;
        if (spots.every(s => x >= s.x + s.w || x + w <= s.x || y >= s.y + s.h || y + h <= s.y)) { spots.push({ x, y, w, h }); break; }
      }
    }
    top = Math.min(...spots.map(s => s.y));
    bottom = Math.max(...spots.map(s => s.y + s.h));
    if (bottom - top <= maxH || small <= 14) break;
    small *= .95; big *= .95;
  }
  list.forEach((w, i) => { w.style.transform = `translate(${spots[i].x}px,${spots[i].y - top}px)`; });
  $('#cloud').style.height = bottom - top + 'px';
}

function pickTopic(t) {
  if (picked.has(t)) picked.delete(t);
  else {
    // a dimmed word shares no project with the current selection, so it starts a new one
    if (!shown.some(p => p.topics.includes(t))) {
      picked.clear();
      ['#q', '#year', '#technique'].forEach(s => { $(s).value = ''; });
    }
    picked.add(t);
  }
  draw();
}

// ---- timeline ----
const tiles = new Map();
const SHEET = 12; // tiles per row in img/tile/<year>.webp, in id order (tools/make_images.py)
const byId = (a, b) => a.localeCompare(b, 'en', { numeric: true });
// Shows a larger picture of the map under the pointer, just above its tile.
function peek(p, a) {
  const box = $('#peek');
  box.hidden = !p;
  if (!p) return;
  const hero = $('.hero').getBoundingClientRect(), r = a.getBoundingClientRect(), w = 230;
  box.replaceChildren(el('img', { src: `img/card/${p.id}.webp`, alt: '', width: p.w, height: p.h }), el('b', { textContent: p.title }));
  box.style.left = Math.max(8, Math.min(hero.width - w - 8, r.left + r.width / 2 - hero.left - w / 2)) + 'px';
  box.style.bottom = hero.bottom - r.top + 8 + 'px';
}
function drawYears(years) {
  years.forEach(y => {
    const ps = all.filter(p => p.year === y);
    const stack = el('div', { className: 'stack' });
    const spot = new Map(ps.map(p => p.id).sort(byId).map((id, i) => [id, i])), rows = Math.ceil(ps.length / SHEET);
    ps.forEach(p => {
      const a = el('a', { href: '#' + p.id, className: p.final ? '' : 'minor', ariaLabel: `${p.title}, ${names(p)}, ${y}` }), i = spot.get(p.id);
      a.style.backgroundImage = `url(img/tile/${y}.webp)`;
      a.style.backgroundSize = `${SHEET * 100}% ${rows * 100}%`;
      a.style.backgroundPosition = `${i % SHEET / (SHEET - 1) * 100}% ${rows > 1 ? Math.floor(i / SHEET) / (rows - 1) * 100 : 0}%`;
      a.onmouseenter = a.onfocus = () => { focusOn({ project: p }); peek(p, a); };
      a.onmouseleave = a.onblur = () => { focusOn(null); peek(null); };
      tiles.set(p, a);
      stack.append(a);
    });
    const pick = el('button', { type: 'button' }, el('b', { textContent: y }));
    pick.dataset.year = y;
    pick.onclick = () => { $('#year').value = +$('#year').value === y ? '' : y; draw(); };
    const col = el('div', { className: 'col' }, stack, pick);
    col.setAttribute('role', 'listitem');
    // a final project covers four cells, any other map one
    col.style.setProperty('--n', Math.max(4, Math.ceil(ps.reduce((n, p) => n + (p.final ? 4 : 1), 0) / 11 / 2) * 2));
    $('#years').append(col);
  });
}

// Links topics and projects: brightens what is related to the selection or the hovered item, and draws lines between them.
function focusOn(f) {
  const topic = f && f.topic, project = f && f.project;
  let on = topic && !shown.some(p => p.topics.includes(topic)) ? all.filter(p => p.topics.includes(topic))
    : topic ? shown.filter(p => p.topics.includes(topic)) : shown;
  if (project) on = [project];
  const lit = new Set(shown.flatMap(p => p.topics));
  tiles.forEach((a, p) => a.classList.toggle('off', !(project ? shown : on).includes(p)));
  words.forEach((w, t) => {
    w.classList.toggle('off', !lit.has(t));
    w.classList.toggle('hot', !!project && project.topics.includes(t));
    w.setAttribute('aria-pressed', picked.has(t));
  });
  const from = project ? project.topics.filter(t => words.has(t)) : topic ? [topic] : [...picked].filter(t => words.has(t));
  drawLinks(from, from.length ? on : []);
  const say = $('#say');
  if (project) say.textContent = `${project.title}, ${project.year}`;
  else if (topic) say.textContent = `${cap(topic)}: ${count(on.length)} ${span(on)}`;
  else if (!filtered()) say.textContent = `${words.size} topics across ${all.length} maps.` + (innerWidth > 700 ? ' The contours rise where topics have more maps.' : '');
  else if (!shown.length) say.textContent = 'No maps match these filters';
  else if (onlyYear()) say.textContent = `Maps from ${$('#year').value}`;
  else say.textContent = `${[...picked].map(cap).join(' + ') || 'Selected'}: ${count(shown.length)} ${span(shown)}`;
}

function drawLinks(topics, ps) {
  const box = $('#links').getBoundingClientRect();
  const d = topics.flatMap(t => {
    const w = words.get(t).getBoundingClientRect();
    const x1 = w.left + w.width / 2 - box.left, y1 = w.bottom - box.top;
    return ps.map(p => {
      const r = tiles.get(p).getBoundingClientRect();
      const x2 = r.left + r.width / 2 - box.left, y2 = r.top - box.top, m = (y1 + y2) / 2;
      return `M${x1},${y1}C${x1},${m} ${x2},${m} ${x2},${y2}`;
    });
  }).join('');
  $('#links').style.strokeOpacity = Math.max(.18, Math.min(.8, 14 / (topics.length * ps.length || 1)));
  $('#links').innerHTML = d ? `<path d="${d}"/>` : '';
}

// ---- gallery ----
const onlyYear = () => $('#year').value && !picked.size && !$('#q').value.trim() && !$('#technique').value;
const filtered = () => picked.size || $('#q').value.trim() || $('#year').value || $('#technique').value;
// these course maps get their own rows, shown in full
const OWN = [['Flow maps', 'flow map'], ['Self-organizing maps', 'self-organizing map']];
const types = p => p.technique.map(t => t === 'multivariate' && p.method ? `${t} (${p.method})` : t).join(', ');
const rowOf = p => p.final ? -1 : OWN.findIndex(([, t]) => p.method === t || p.technique.includes(t));
const FEW = innerWidth < 700 ? 9 : 18; // course maps shown per group before "Show all"
function draw() {
  const q = $('#q').value.trim().toLowerCase(), y = $('#year').value, m = $('#technique').value, by = $('#group').value;
  shown = all.filter(p => (!y || p.year === +y) && (!m || p.technique.includes(m)) && [...picked].every(t => p.topics.includes(t)) &&
    (!q || [p.title, p.blurb, p.place, p.theme, types(p), ...p.topics, names(p)].join(' ').toLowerCase().includes(q)));
  const any = !!filtered();
  $('#count').textContent = onlyYear() ? '' : any ? `${shown.length} of ${all.length} maps` : `${all.length} maps`;
  $('#clear').hidden = $('#undo').hidden = !any;
  $('#see').hidden = !any || !shown.length;
  $('#featured').hidden = any;
  $('.hero').classList.toggle('filtered', any);
  document.querySelectorAll('.col>button').forEach(b => b.setAttribute('aria-pressed', b.dataset.year === y));
  $('#chips').replaceChildren(...[...picked].map(t => el('button', { type: 'button', textContent: cap(t) + ' \u00d7', ariaLabel: `Remove topic ${t}`, onclick: () => pickTopic(t) })));
  const groups = [...new Set(shown.map(p => p[by]))].sort(by === 'year' ? (a, b) => b - a : undefined);
  const sets = groups.map(g => [g, shown.filter(p => p[by] === g).sort((a, b) => by === 'year' ? 0 : b.year - a.year)]);
  $('#list').replaceChildren(...sets.map(([g, ps]) => {
    const finals = ps.filter(p => p.final), own = OWN.map((_, i) => ps.filter(p => rowOf(p) === i)), rest = ps.filter(p => !p.final && rowOf(p) < 0), dated = by !== 'year';
    const s = el('section', { className: 'cohort' }, el('h2', { textContent: dated ? g : 'Spring ' + g }));
    if (finals.length) s.append(el('div', { className: 'row' }, ...finals.map(p => card(p, false, dated))));
    own.forEach((maps, i) => { if (maps.length) s.append(el('h3', { textContent: OWN[i][0] }), el('div', { className: 'row flows' + (i ? ' soms' : '') }, ...maps.map(p => card(p, false, dated)))); });
    if (rest.length) {
      const row = el('div', { className: 'row minor' }), few = any || rest.length <= FEW + 4 ? rest.length : FEW;
      row.append(...rest.slice(0, few).map(p => card(p, false, dated)));
      s.append(el('h3', { textContent: own.flat().length ? 'Other course maps' : 'Course maps' }), row);
      if (few < rest.length) {
        const more = el('button', { type: 'button', className: 'more', textContent: `Show all other course maps: ${g}` });
        more.onclick = () => { const next = rest.slice(few).map(p => card(p, false, dated)); row.append(...next); more.remove(); next[0].querySelector('a').focus(); };
        s.append(more);
      }
    }
    return s;
  }));
  if (!shown.length) $('#list').append(el('p', { className: 'empty', textContent: 'No maps match these filters. Try a broader search or clear the filters.' }));
  shown = sets.flatMap(([, ps]) => [...ps.filter(p => p.final), ...OWN.flatMap((_, i) => ps.filter(p => rowOf(p) === i)), ...ps.filter(p => !p.final && rowOf(p) < 0)]); // the viewer steps through projects in page order
  focusOn(null);
  raise();
  const params = new URLSearchParams([...picked].map(t => ['topic', t]));
  if (y) params.set('year', y);
  history.replaceState(null, '', location.pathname + (params.size ? '?' + params : '') + location.hash);
}

function card(p, feature, dated = feature) {
  const c = el('article', { className: 'card' },
    el('a', { href: '#' + p.id },
      el('span', { className: 'pic' }, el('img', { src: `img/card/${p.id}.webp`, alt: '', width: p.w, height: p.h, loading: 'lazy' })),
      el('h3', { textContent: p.title })),
    el('p', { textContent: names(p) + (dated ? ', ' + p.year : '') }),
    feature ? el('p', { className: 'about', textContent: p.blurb }) : null);
  c.style.setProperty('--ar', Math.min(2.3, Math.max(0.85, p.w / p.h)).toFixed(3));
  return c;
}

function drawPeople(students) {
  [...new Set(students.map(s => s.year))].sort((a, b) => b - a).forEach(y => {
    const ul = el('ul');
    students.filter(s => s.year === y).forEach(s => ul.append(personItem(s)));
    $('#people').append(el('div', { className: 'cls' }, el('h3', { textContent: y }), ul));
  });
}

const view = $('#view');
function route() {
  const p = all.find(x => '#' + x.id === location.hash);
  if (!p) { if (view.open) view.close(); return; }
  current = p;
  $('#v-img').src = `img/full/${p.id}.webp`;
  $('#v-img').alt = `Map: ${p.title}`;
  $('#v-year').textContent = `Spring ${p.year}`;
  $('#v-title').textContent = p.title;
  $('#v-blurb').textContent = p.blurb;
  const go = $('#v-go');
  go.hidden = !p.url;
  go.textContent = p.final ? 'Open the project' : 'Open the map';
  if (p.url) go.href = p.url;
  $('#v-topics').replaceChildren(...p.topics.map(t => el('button', { type: 'button', textContent: cap(t), onclick: () => {
    view.close();
    $('#filters').reset();
    setTimeout(() => { picked.add(t); draw(); $('#topics').scrollIntoView(); });
  } })));
  $('#v-who').textContent = p.people.length > 1 ? 'Team portfolios' : 'Student portfolio';
  $('#v-people').replaceChildren(...p.people.map(personItem));
  $('#v-facts').replaceChildren(...[['Type', p.final ? 'Final project' : 'Course map'], ['Place', p.place], ['Theme', p.theme], ['Map type', types(p)]]
    .filter(f => f[1]).flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]));
  if (!view.open) view.showModal();
  view.scrollTop = 0;
}
function step(n) {
  const set = shown.includes(current) ? shown : all;
  const i = (set.indexOf(current) + n + set.length) % set.length;
  history.replaceState(null, '', '#' + set[i].id);
  route();
}
$('#prev').onclick = () => step(-1);
$('#next').onclick = () => step(1);
$('#close').onclick = () => view.close();
view.addEventListener('click', e => { if (e.target === view) view.close(); });
view.addEventListener('close', () => { if (all.some(x => '#' + x.id === location.hash)) history.replaceState(null, '', location.pathname + location.search); });
view.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') step(-1);
  if (e.key === 'ArrowRight') step(1);
});
