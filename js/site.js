// Renders the gallery from data/projects.json. To add a project, add a record there and
// its three images in img/full, img/card and img/tile (see README).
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
  all.filter(p => p.featured).sort((a, b) => b.year - a.year).forEach(p => $('#f-row').append(card(p, true)));
  drawPeople(d.students);
  d.templates.forEach(t => $('#templates').append(el('li', {}, el('a', { href: t.url, textContent: t.title }))));
  const params = new URLSearchParams(location.search);
  params.getAll('topic').filter(t => words.has(t)).forEach(t => picked.add(t));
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
const count = n => n + (n === 1 ? ' project' : ' projects');
const span = ps => { const y = ps.map(p => p.year), a = Math.min(...y), b = Math.max(...y); return a === b ? `in ${a}` : `from ${a} to ${b}`; };

// ---- word cloud ----
function drawCloud() {
  const n = new Map();
  all.forEach(p => p.topics.forEach(t => n.set(t, (n.get(t) || 0) + 1)));
  [...n].filter(x => x[1] > 1).sort((a, b) => a[0].localeCompare(b[0])).forEach(([t, c]) => {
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
}

// Places words from the most to the least common along a widening spiral, shrinking the type until the cloud fits.
function layoutCloud(W) {
  const list = [...words.values()].sort((a, b) => b.n - a.n);
  const lo = list.at(-1).n, hi = list[0].n;
  const narrow = W < 640, maxH = narrow ? Infinity : Math.max(270, Math.min(400, innerHeight * .42));
  let small = narrow ? 14.5 : 21, big = narrow ? 25 : 66, spots, top, bottom;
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
function drawYears(years) {
  years.forEach(y => {
    const ps = all.filter(p => p.year === y);
    const stack = el('div', { className: 'stack' });
    ps.forEach(p => {
      const a = el('a', { href: '#' + p.id, ariaLabel: `${p.title}, ${names(p)}, ${y}` },
        el('img', { src: `img/tile/${p.id}.webp`, alt: '', width: 120, height: 120 }));
      a.onmouseenter = a.onfocus = () => focusOn({ project: p });
      a.onmouseleave = a.onblur = () => focusOn(null);
      tiles.set(p, a);
      stack.append(a);
    });
    const pick = el('button', { type: 'button', ariaLabel: `${y}, ${count(ps.length)}` },
      el('b', { textContent: y }), el('span', { textContent: ps.length + (ps.length === 1 ? ' map' : ' maps') }));
    pick.dataset.year = y;
    pick.onclick = () => { $('#year').value = +$('#year').value === y ? '' : y; draw(); };
    const col = el('div', { className: 'col' }, stack, pick);
    col.setAttribute('role', 'listitem');
    col.style.setProperty('--n', ps.length < 4 ? 2 : 4);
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
  const from = project ? project.topics.filter(t => words.has(t)) : topic ? [topic] : [...picked];
  drawLinks(from, from.length ? on : []);
  const say = $('#say');
  if (project) say.textContent = `${project.title}, ${project.year}`;
  else if (topic) say.textContent = `${cap(topic)}: ${count(on.length)} ${span(on)}`;
  else if (!filtered()) say.textContent = `${words.size} topics across ${all.length} projects`;
  else say.textContent = shown.length ? `${[...picked].map(cap).join(' + ') || 'Selected'}: ${count(shown.length)} ${span(shown)}` : 'No projects match these filters';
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
  $('#links').innerHTML = d ? `<path d="${d}"/>` : '';
}

// ---- gallery ----
const filtered = () => picked.size || $('#q').value.trim() || $('#year').value || $('#technique').value;
function draw() {
  const q = $('#q').value.trim().toLowerCase(), y = $('#year').value, m = $('#technique').value, by = $('#group').value;
  shown = all.filter(p => (!y || p.year === +y) && (!m || p.technique.includes(m)) && [...picked].every(t => p.topics.includes(t)) &&
    (!q || [p.title, p.blurb, p.place, p.theme, ...p.topics, names(p)].join(' ').toLowerCase().includes(q)));
  const any = !!filtered();
  $('#count').textContent = any ? `${shown.length} of ${all.length} projects` : `${all.length} projects`;
  $('#clear').hidden = $('#undo').hidden = !any;
  $('#see').hidden = !any || !shown.length;
  $('#featured').hidden = any;
  document.querySelectorAll('.col>button').forEach(b => b.setAttribute('aria-pressed', b.dataset.year === y));
  $('#chips').replaceChildren(...[...picked].map(t => el('button', { type: 'button', textContent: cap(t) + ' \u00d7', ariaLabel: `Remove topic ${t}`, onclick: () => pickTopic(t) })));
  const groups = [...new Set(shown.map(p => p[by]))].sort(by === 'year' ? (a, b) => b - a : undefined);
  const sets = groups.map(g => [g, shown.filter(p => p[by] === g).sort((a, b) => by === 'year' ? 0 : b.year - a.year)]);
  $('#list').replaceChildren(...sets.map(([g, ps]) => el('section', { className: 'cohort' },
    el('h2', {}, by === 'year' ? 'Spring ' + g : g, el('span', { textContent: count(ps.length) })),
    el('div', { className: 'row' }, ...ps.map(p => card(p, false, by !== 'year'))))));
  if (!shown.length) $('#list').append(el('p', { className: 'empty', textContent: 'No projects match these filters. Try a broader search or clear the filters.' }));
  shown = sets.flatMap(s => s[1]); // the viewer steps through projects in page order
  focusOn(null);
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
  if (p.url) go.href = p.url;
  $('#v-topics').replaceChildren(...p.topics.map(t => el('button', { type: 'button', textContent: cap(t), onclick: () => {
    view.close();
    $('#filters').reset();
    setTimeout(() => { picked.add(t); draw(); $('#topics').scrollIntoView(); });
  } })));
  $('#v-who').textContent = p.people.length > 1 ? 'Team portfolios' : 'Student portfolio';
  $('#v-people').replaceChildren(...p.people.map(personItem));
  $('#v-facts').replaceChildren(...[['Type', p.final ? 'Final project' : 'Course assignment'], ['Place', p.place], ['Theme', p.theme], ['Map type', p.technique.join(', ')]]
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
