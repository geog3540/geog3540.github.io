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
let all = [], shown = [], current = null;

fetch('data/projects.json').then(r => {
  if (!r.ok) throw new Error(r.status);
  return r.json();
}).then(start).catch(() => {
  $('#list').append(el('p', { className: 'empty', textContent: 'The project list could not be loaded. Reload the page to try again.' }));
});

function start(d) {
  all = d.projects;
  const years = [...new Set(all.map(p => p.year))].sort();
  drawYears(years);
  fill('#year', [...years].reverse());
  fill('#theme', [...new Set(all.map(p => p.theme))].sort());
  fill('#technique', [...new Set(all.flatMap(p => p.technique))].sort());
  drawPeople(d.students);
  d.templates.forEach(t => $('#templates').append(el('li', {}, el('a', { href: t.url, textContent: t.title }))));
  draw();
  $('#filters').addEventListener('input', draw);
  $('#filters').addEventListener('submit', e => e.preventDefault());
  $('#filters').addEventListener('reset', () => setTimeout(draw));
  addEventListener('hashchange', route);
  route();
}

const fill = (sel, values) => values.forEach(v => $(sel).append(new Option(String(v)[0].toUpperCase() + String(v).slice(1), v)));

function drawYears(years) {
  years.forEach(y => {
    const ps = all.filter(p => p.year === y);
    const stack = el('div', { className: 'stack' });
    ps.forEach(p => {
      const a = el('a', { href: '#' + p.id, ariaLabel: `${p.title}, ${names(p)}, ${y}` },
        el('img', { src: `img/tile/${p.id}.webp`, alt: '', width: 120, height: 120, loading: 'lazy' }));
      const say = () => $('#readout').replaceChildren(p.title + ' ', el('span', { textContent: names(p) }));
      a.addEventListener('mouseenter', say);
      a.addEventListener('focus', say);
      stack.append(a);
    });
    const pick = el('button', { type: 'button', ariaLabel: `Show projects from ${y}` },
      el('b', { textContent: y }), el('span', { textContent: ps.length + (ps.length === 1 ? ' map' : ' maps') }));
    pick.addEventListener('click', () => {
      $('#filters').reset();
      setTimeout(() => { $('#year').value = y; draw(); $('#gallery').scrollIntoView(); });
    });
    const col = el('div', { className: 'col' }, stack, pick);
    col.setAttribute('role', 'listitem');
    col.style.setProperty('--n', ps.length < 4 ? 2 : 4);
    $('#years').append(col);
  });
}

function draw() {
  const q = $('#q').value.trim().toLowerCase(), y = $('#year').value, t = $('#theme').value, m = $('#technique').value;
  shown = all.filter(p => (!y || p.year === +y) && (!t || p.theme === t) && (!m || p.technique.includes(m)) &&
    (!q || [p.title, p.blurb, p.place, names(p)].join(' ').toLowerCase().includes(q)));
  $('#count').textContent = shown.length === all.length ? `${all.length} projects` : `${shown.length} of ${all.length} projects`;
  $('#clear').hidden = !(q || y || t || m);
  const list = $('#list');
  list.replaceChildren();
  if (!shown.length) list.append(el('p', { className: 'empty', textContent: 'No projects match these filters. Try a broader search or clear the filters.' }));
  [...new Set(shown.map(p => p.year))].sort((a, b) => b - a).forEach(yr => {
    const ps = shown.filter(p => p.year === yr);
    const row = el('div', { className: 'row' });
    ps.forEach(p => row.append(card(p)));
    list.append(el('section', { className: 'cohort' },
      el('h2', {}, 'Spring ' + yr, el('span', { textContent: ps.length + (ps.length === 1 ? ' project' : ' projects') })), row));
  });
  // the viewer steps through projects in the order they appear on the page
  shown.sort((a, b) => b.year - a.year);
}

function card(p) {
  const c = el('article', { className: 'card' },
    el('a', { href: '#' + p.id },
      el('span', { className: 'pic' }, el('img', { src: `img/card/${p.id}.webp`, alt: '', width: p.w, height: p.h, loading: 'lazy' })),
      el('h3', { textContent: p.title })),
    el('p', { textContent: names(p) }));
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
