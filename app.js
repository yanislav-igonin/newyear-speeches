'use strict';
const D = window.DATA, TOPICS = D.topics, ROWS = D.rows;
const $ = (s) => document.querySelector(s);
const byId = Object.fromEntries(ROWS.map((r) => [r.id, r]));
const topicName = (id) => TOPICS.find((t) => t.id === id).name;
const WORD = ['нет', 'упоминание', 'заметный блок', 'главная тема'];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => s.toLowerCase().replace(/\u0451/g, '\u0435');
const ru = (a, b) => a.country.localeCompare(b.country, 'ru');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(max-width: 1199px)');
const face = (r) => 'faces/s/' + r.id + '.webp';
const yt = (r, t) => 'https://youtu.be/' + encodeURIComponent(r.yt) + (t ? '?t=' + Math.floor(t) : '');
const mmss = (t) => { t = Math.floor(t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = String(t % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + s : m + ':' + s; };

/* ---------- state in the hash ---------- */
const DEF = { v: 'map', t: 'economy', s: '', d: 'desc', c: '', q: '', r: '' };
function parse() {
  const p = new URLSearchParams(location.hash.slice(1)), st = { ...DEF };
  for (const k in DEF) if (p.has(k)) st[k] = p.get(k);
  if (!TOPICS.some((t) => t.id === st.t)) st.t = DEF.t;
  if (st.s !== 'country') st.s = '';
  if (st.d !== 'asc') st.d = 'desc';
  if (st.v !== 'table') st.v = 'map';
  if (!byId[st.c]) st.c = '';
  return st;
}
const ser = (st) => { const p = new URLSearchParams(); for (const k in DEF) if (st[k] !== DEF[k]) p.set(k, st[k]); return p.toString(); };
let state = parse();
function go(patch, push = true) {
  const next = { ...state, ...patch }, url = '#' + ser(next);
  if (push) history.pushState({ card: !!(patch.c && !state.c) }, '', url);
  else history.replaceState(history.state, '', url);
  state = next;
  render();
}
addEventListener('popstate', () => { state = parse(); render(); });

const match = (r) => (!state.r || r.region === state.r) && (!state.q || norm(r.country + ' ' + r.who).includes(norm(state.q.trim())));
function sorted() {
  const k = state.d === 'asc' ? 1 : -1, t = state.t;
  const cmp = state.s === 'country' ? (a, b) => ru(a, b) * k : (a, b) => (a.topics[t] - b.topics[t]) * k || ru(a, b);
  return ROWS.filter(match).sort(cmp);
}
const sortText = () => state.s === 'country'
  ? 'по названию страны, ' + (state.d === 'asc' ? 'от А до Я' : 'от Я до А')
  : 'по теме «' + topicName(state.t) + '», ' + (state.d === 'desc' ? 'от большего к меньшему' : 'от меньшего к большему');

/* ---------- map geometry: Natural Earth I projection, 1000 units wide ---------- */
function nat(lon, lat) {
  const l = lon * Math.PI / 180, p = lat * Math.PI / 180, p2 = p * p, p4 = p2 * p2;
  return [l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))),
    p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))];
}
const S = 500 / (0.8707 * Math.PI), TOP = nat(0, 84)[1], MW = 1000, MH = (TOP - nat(0, -58)[1]) * S;
const P = (lon, lat) => { const [x, y] = nat(lon, Math.max(-58, lat)); return [500 + x * S, (TOP - y) * S]; };
const A3 = { azerbaijan: 'AZE', armenia: 'ARM', belarus: 'BLR', georgia: 'GEO', kazakhstan: 'KAZ', kyrgyzstan: 'KGZ', latvia: 'LVA', lithuania: 'LTU', moldova: 'MDA', russia: 'RUS', uzbekistan: 'UZB', ukraine: 'UKR', bulgaria: 'BGR', uk: 'GBR', hungary: 'HUN', germany: 'DEU', greece: 'GRC', denmark: 'DNK', italy: 'ITA', norway: 'NOR', poland: 'POL', slovakia: 'SVK', slovenia: 'SVN', turkey: 'TUR', france: 'FRA', montenegro: 'MNE', australia: 'AUS', china: 'CHN', malaysia: 'MYS', thailand: 'THA', taiwan: 'TWN', fiji: 'FJI', 'south-korea': 'KOR', bolivia: 'BOL', venezuela: 'VEN', guyana: 'GUY', colombia: 'COL', cuba: 'CUB', mexico: 'MEX', nicaragua: 'NIC', chile: 'CHL', algeria: 'DZA', benin: 'BEN', 'burkina-faso': 'BFA', gabon: 'GAB', gambia: 'GMB', guinea: 'GIN', cameroon: 'CMR', kenya: 'KEN', mali: 'MLI', namibia: 'NAM', congo: 'COG', senegal: 'SEN', 'sierra-leone': 'SLE', tanzania: 'TZA', togo: 'TGO', tunisia: 'TUN', uganda: 'UGA', chad: 'TCD', 'south-africa': 'ZAF', 'south-sudan': 'SDS', japan: 'JPN', canada: 'CAN', luxembourg: 'LUX', nigeria: 'NGA', pakistan: 'PAK', kosovo: 'KOS', 'north-macedonia': 'MKD', switzerland: 'CHE', finland: 'FIN', czechia: 'CZE', tajikistan: 'TJK', 'ivory-coast': 'CIV', 'costa-rica': 'CRI', mongolia: 'MNG' };
const EXTRA = { singapore: [103.82, 1.35] }; // Singapore has no polygon at 110m
const idByA3 = Object.fromEntries(Object.entries(A3).map(([k, v]) => [v, k]));
const geoByA3 = Object.fromEntries(window.GEO.map((f) => [f.a, f]));
const pathOf = (f) => f.p.map((poly) => poly.map((ring) => 'M' + ring.map(([lo, la]) => P(lo, la).map((n) => n.toFixed(1)).join(' ')).join('L') + 'Z').join('')).join('');

$('#land').setAttribute('d', window.GEO.filter((f) => !idByA3[f.a]).map(pathOf).join(''));
$('#ours').innerHTML = window.GEO.filter((f) => idByA3[f.a]).map((f) => `<path data-id="${idByA3[f.a]}" d="${pathOf(f)}"/>`).join('');

/* ---------- faces ---------- */
const SIZE = [20, 30, 42, 58], RING = [1, 2, 3, 5];
const layerEl = $('#layer'), mapEl = $('#map'), worldEl = $('#world');
const faces = ROWS.map((r) => {
  const ll = EXTRA[r.id] || geoByA3[A3[r.id]].l;
  const el = document.createElement('button');
  el.type = 'button'; el.className = 'face'; el.dataset.id = r.id;
  el.innerHTML = `<img src="${esc(face(r))}" alt="" decoding="async"><span class="nm">${esc(r.country)}</span>`;
  layerEl.appendChild(el);
  const [mx, my] = P(ll[0], ll[1]);
  return { r, el, mx, my, x: 0, y: 0, rad: 0, d: 0, lw: r.country.length * 7.4 + 10 };
});
console.assert(faces.every((f) => isFinite(f.mx) && isFinite(f.my)), 'every country needs a map anchor');

const view = { k: 1, tx: 0, ty: 0, W: 0, H: 0, moved: false };
let layoutK = -1, frame = 0;
const draw = () => { if (!frame) frame = requestAnimationFrame(paint); };
function fit(world) {
  const { W, H } = view, info = narrow.matches ? 0 : document.querySelector('.mapinfo').offsetHeight + 16;
  const Ha = H - info - 12;
  view.kFit = Math.min(W / MW * 0.96, Ha / MH);
  if (!world && narrow.matches) { // phone: start on Europe and its neighbours, the rest is a drag away
    view.k = W / MW * 2.9; const [cx, cy] = P(22, 40); view.tx = W / 2 - cx * view.k; view.ty = H * 0.5 - cy * view.k;
  } else {
    view.k = view.kFit; view.tx = (W - MW * view.k) / 2; view.ty = 12 + Math.max(0, (Ha - MH * view.k) / 2);
  }
  draw();
}
function zoomAt(px, py, f) {
  const k = Math.min(Math.max(view.k * f, view.W / MW * 0.7), view.W / MW * (narrow.matches ? 40 : 20));
  view.tx = px - (px - view.tx) * k / view.k; view.ty = py - (py - view.ty) * k / view.k; view.k = k; view.moved = true; draw();
}
function pan(dx, dy) {
  view.tx = Math.min(Math.max(view.tx + dx, view.W / 2 - MW * view.k), view.W / 2);
  view.ty = Math.min(Math.max(view.ty + dy, view.H / 2 - MH * view.k), view.H / 2);
  view.moved = true; draw();
}
function paint() {
  frame = 0;
  worldEl.setAttribute('transform', `translate(${view.tx.toFixed(1)} ${view.ty.toFixed(1)}) scale(${view.k.toFixed(4)})`);
  layerEl.style.transform = `translate(${view.tx.toFixed(1)}px,${view.ty.toFixed(1)}px)`;
  if (view.k !== layoutK) layout();
  const lx = midTop[0] * view.k + 8 + view.tx; // hide the midnight caption when its line is off screen
  $('#midlabel').hidden = lx < 0 || lx > view.W - 150;
  $('#mapview').classList.toggle('zoomed', view.k > (view.kFit || view.k) * 1.15);
}

// Faces keep a fixed pixel size, so zooming in spreads crowded regions; this pass pushes overlapping circles apart.
function layout() {
  layoutK = view.k;
  const k = view.k, t = state.t;
  // faces grow a little as you zoom in, but much slower than the map, so crowded regions open up
  const z = Math.max(0, Math.log2(k / (view.kFit || k))), sc = narrow.matches ? Math.min(0.4 + 0.17 * z, 0.95) : Math.min(0.58 + 0.17 * z, 1);
  const vis = faces.filter((f) => !f.el.hidden);
  for (const f of vis) {
    const s = f.r.topics[t];
    f.d = Math.round(SIZE[s] * sc); f.rad = f.d / 2 + RING[s]; f.x = f.ax = f.mx * k; f.y = f.ay = f.my * k;
  }
  vis.sort((a, b) => b.rad - a.rad || ru(a.r, b.r));
  for (let it = 0; it < 400; it++) {
    let hit = false;
    for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
      const a = vis[i], b = vis[j];
      let dx = b.x - a.x, dy = b.y - a.y, dd = Math.hypot(dx, dy);
      const min = a.rad + b.rad + 3;
      if (dd >= min) continue;
      if (dd < 0.01) { dx = Math.cos(i * 2.4 + j); dy = Math.sin(i * 2.4 + j); dd = 1; }
      const push = (min - dd) / dd, wa = b.rad / (a.rad + b.rad), wb = 1 - wa;
      a.x -= dx * push * wa; a.y -= dy * push * wa; b.x += dx * push * wb; b.y += dy * push * wb; hit = true;
    }
    if (!hit) break;
  }
  let lead = '', dots = '';
  const placed = [];
  const free = (x1, y1, x2, y2, own) => vis.every((o) => o === own || x2 < o.x - o.rad || x1 > o.x + o.rad || y2 < o.y - o.rad || y1 > o.y + o.rad)
    && placed.every((p) => x2 < p[0] || x1 > p[2] || y2 < p[1] || y1 > p[3]);
  for (const f of vis) {
    f.el.style.width = f.el.style.height = f.d + 'px';
    f.el.style.transform = `translate(${(f.x - f.d / 2).toFixed(1)}px,${(f.y - f.d / 2).toFixed(1)}px)`;
    dots += `M${f.ax.toFixed(1)} ${f.ay.toFixed(1)}m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0`;
    if (Math.hypot(f.x - f.ax, f.y - f.ay) > f.rad * 0.6) lead += `M${f.ax.toFixed(1)} ${f.ay.toFixed(1)}L${f.x.toFixed(1)} ${f.y.toFixed(1)}`;
    const x1 = f.x - f.lw / 2, y1 = f.y + f.rad + 1, x2 = f.x + f.lw / 2, y2 = y1 + 17;
    const ok = free(x1, y1, x2, y2, f);
    if (ok) placed.push([x1, y1, x2, y2]);
    f.el.classList.toggle('lab', ok);
  }
  $('#leaders').setAttribute('d', lead);
  $('#dots').setAttribute('d', dots);
  const [mx, my] = midTop;
  $('#midlabel').style.transform = `translate(${(mx * k + 8).toFixed(1)}px,${(my * k).toFixed(1)}px)`;
}

/* midnight meridian: where local solar time is 00:00 right now */
let midTop = [0, 0];
function midnight() {
  const now = new Date(), h = now.getUTCHours() + now.getUTCMinutes() / 60;
  let lon = -h * 15; lon = ((lon + 540) % 360) - 180;
  const pts = []; for (let la = -58; la <= 84; la += 2) pts.push(P(lon, la).map((n) => n.toFixed(1)).join(' '));
  $('#midnight').setAttribute('d', 'M' + pts.join('L'));
  midTop = P(lon, 70); layoutK = -1; draw();
}
midnight(); setInterval(midnight, 60000);

/* pointer: drag to pan, pinch and wheel to zoom; a drag never counts as a click */
const ptrs = new Map(); let dragged = false, travel = 0;
mapEl.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) { dragged = false; travel = 0; }
});
addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  const box = mapEl.getBoundingClientRect();
  if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()], d0 = Math.hypot(a.x - b.x, a.y - b.y), m0x = (a.x + b.x) / 2, m0y = (a.y + b.y) / 2;
    p.x = e.clientX; p.y = e.clientY;
    const d1 = Math.hypot(a.x - b.x, a.y - b.y), m1x = (a.x + b.x) / 2, m1y = (a.y + b.y) / 2;
    if (d0 > 0) zoomAt(m1x - box.left, m1y - box.top, d1 / d0);
    pan(m1x - m0x, m1y - m0y); dragged = true; return;
  }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  travel += Math.abs(dx) + Math.abs(dy);
  if (travel > 6) { dragged = true; mapEl.classList.add('grab'); pan(dx, dy); }
});
const up = (e) => { ptrs.delete(e.pointerId); if (!ptrs.size) mapEl.classList.remove('grab'); };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
mapEl.addEventListener('click', (e) => { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);
mapEl.addEventListener('wheel', (e) => {
  e.preventDefault(); const box = mapEl.getBoundingClientRect();
  zoomAt(e.clientX - box.left, e.clientY - box.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
}, { passive: false });
mapEl.addEventListener('keydown', (e) => {
  if (e.target !== mapEl) return;
  const m = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
  if (m) { e.preventDefault(); pan(...m); } else if (e.key === '+' || e.key === '=') zoomAt(view.W / 2, view.H / 2, 1.4); else if (e.key === '-') zoomAt(view.W / 2, view.H / 2, 1 / 1.4);
});
mapEl.addEventListener('click', (e) => {
  // a finger is wider than a small face: take the nearest face within 22px before falling back to the country shape
  const b = mapEl.getBoundingClientRect(), px = e.clientX - b.left - view.tx, py = e.clientY - b.top - view.ty;
  let el = e.target.closest('.face'), best = Infinity;
  if (!el) for (const f of faces) { const d = Math.hypot(f.x - px, f.y - py); if (!f.el.hidden && d < Math.max(f.rad, 22) && d < best) { best = d; el = f.el; } }
  el = el || e.target.closest('[data-id]');
  if (el) openCard(el.dataset.id, el);
});
document.querySelector('.zoom').addEventListener('click', (e) => {
  const z = e.target.dataset.zoom; if (!z) return;
  if (z === 'fit') { fit(true); view.moved = true; } else zoomAt(view.W / 2, view.H / 2, z === 'in' ? 1.6 : 1 / 1.6);
});
function measure() {
  const b = mapEl.getBoundingClientRect(); if (!b.width || (b.width === view.W && b.height === view.H)) return;
  const first = !view.W; view.W = b.width; view.H = b.height;
  if (first || !view.moved) fit(); else { layoutK = -1; draw(); }
}
new ResizeObserver(measure).observe(mapEl);

/* ---------- controls ---------- */
const topicsEl = $('#topics');
topicsEl.innerHTML = '<span class="topics-l">Тема:</span>' + TOPICS.map((t) => `<button type="button" data-t="${t.id}">${esc(t.name)}</button>`).join('');
topicsEl.addEventListener('click', (e) => {
  const t = e.target.closest('[data-t]'); if (!t) return;
  const id = t.dataset.t;
  go(id === state.t && !state.s ? { d: state.d === 'desc' ? 'asc' : 'desc' } : { t: id, s: '', d: 'desc' });
});
const regions = [...new Set(ROWS.map((r) => r.region))];
$('#r').insertAdjacentHTML('beforeend', regions.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join(''));
$('#r').addEventListener('change', (e) => go({ r: e.target.value }, false));
$('#q').addEventListener('input', (e) => go({ q: e.target.value }, false));
document.querySelector('.seg').addEventListener('click', (e) => {
  const s = e.target.dataset.sort; if (!s) return;
  go(s === 'country' ? { s: 'country', d: 'asc' } : { s: '', d: s });
});
$('#rows').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) openCard(b.dataset.id, b); });
$('#hmhead').addEventListener('click', (e) => {
  const b = e.target.closest('[data-k]'); if (!b) return;
  const k = b.dataset.k;
  if (k === 'country') go(state.s === 'country' ? { d: state.d === 'asc' ? 'desc' : 'asc' } : { s: 'country', d: 'asc' });
  else go(k === state.t && !state.s ? { d: state.d === 'desc' ? 'asc' : 'desc' } : { t: k, s: '', d: 'desc' });
});
$('#hmbody').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) openCard(tr.dataset.id, tr.querySelector('button')); });

/* ---------- "Выстроить": faces fly between the map and the table rows ---------- */
const onScreen = (b) => b.width > 0 && b.bottom > 0 && b.right > 0 && b.top < innerHeight && b.left < innerWidth;
const rectsOf = (sel) => { const m = {}; document.querySelectorAll(sel).forEach((img) => { const b = img.getBoundingClientRect(); if (onScreen(b)) m[img.closest('[data-id]').dataset.id] = b; }); return m; };
$('#line').addEventListener('click', () => {
  const toTable = state.v === 'map';
  const src = reduced.matches ? {} : rectsOf(toTable ? '.face:not([hidden]) img' : '#hmbody img');
  go({ v: toTable ? 'table' : 'map' });
  if (narrow.matches) scrollTo(0, 0);
  if (!toTable) { measure(); paint(); } // place faces now so their rects are final
  fly(src, toTable ? '#hmbody img' : '.face:not([hidden]) img');
});
function fly(src, sel) {
  const box = $('#flight'), dst = [];
  document.querySelectorAll(sel).forEach((img) => {
    const id = img.closest('[data-id]').dataset.id, b = img.getBoundingClientRect();
    if (src[id] && onScreen(b)) dst.push({ img, b, a: src[id] });
  });
  dst.sort((p, q) => p.b.top - q.b.top || p.b.left - q.b.left);
  dst.forEach(({ img, a, b }, i) => {
    const c = img.cloneNode(); c.className = 'flyer';
    Object.assign(c.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' });
    box.appendChild(c); img.style.visibility = 'hidden';
    c.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width})` }, { transform: 'none' }],
      { duration: 700, delay: Math.min(i * 14, 420), easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' })
      .finished.then(() => { c.remove(); img.style.visibility = ''; });
  });
}

/* ---------- card ---------- */
const card = $('#card'); let opener = null;
function openCard(id, from) { opener = from || null; go({ c: id }); }
function closeCard() { if (history.state && history.state.card) history.back(); else go({ c: '' }, false); }
card.addEventListener('cancel', (e) => { e.preventDefault(); closeCard(); });
card.addEventListener('click', (e) => { if (e.target === card || e.target.closest('[data-close]')) closeCard(); });
const list = (arr, empty) => arr.length ? '<ul>' + arr.map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>' : `<p class="empty">${empty}</p>`;
function fillCard(r) {
  const tops = TOPICS.map((t) => ({ t, s: r.topics[t.id] })).sort((a, b) => b.s - a.s);
  const page = /^https:\/\//.test(r.credit.page) ? r.credit.page : '';
  card.innerHTML = `<div class="card-in">
  <div class="cardbar"><button type="button" class="close" data-close>Закрыть</button><span>или клавиша Esc</span></div>
  <header class="cardhead">
    <img class="cardface" src="faces/l/${esc(r.id)}.webp" alt="${esc(r.who)}" width="128" height="128">
    <div><p class="cardregion">${esc(r.region)}</p><h2 id="cardtitle" style="--len:${Math.max(6, ...r.country.split(/[\s-]/).map((w) => w.length))}">${esc(r.country)}</h2><p class="cardwho"><b>${esc(r.who)}</b>, ${esc(r.post)}</p></div>
  </header>
  ${r.yt ? `<a class="yt" href="${yt(r)}" target="_blank" rel="noopener"><b>Смотреть обращение на YouTube</b><span>${esc(String(r.min).replace('.', ','))} мин, канал ${esc(r.channel)}</span></a>`
    : `<a class="yt read" href="${esc(r.src.url)}" target="_blank" rel="noopener"><b>Читать речь в оригинале</b><span>Источник: ${esc(r.src.name)}</span></a>`}
  <p class="gist">${esc(r.gist)}</p>
  <p class="tone">Тон: ${esc(r.tone)}</p>
  <section><h3>Краткое содержание</h3><p>${esc(r.summary)}</p></section>
  <section><h3>Темы речи</h3><ul class="bars" aria-label="Оценка по темам от 0 до 3">${tops.map(({ t, s }) =>
    `<li class="${t.id === state.t ? 'cur' : ''}"><span class="bn">${esc(t.name)}</span><span class="bar b${s}" aria-hidden="true"><i></i><i></i><i></i></span><span class="bw">${s} - ${WORD[s]}</span></li>`).join('')}</ul>
    <p class="ai">Оценки ставила нейросеть по ${r.yt ? 'расшифровке' : 'тексту'} речи.</p></section>
  <div class="four">
    <section><h3>Чем хвастается</h3>${list(r.boasts, 'Хвастовства нет.')}</section>
    <section><h3>Что обещает</h3>${list(r.promises, 'Обещаний нет.')}</section>
    <section><h3>Что признает</h3>${list(r.admits, 'Признаний нет.')}</section>
    <section><h3>Кого винит</h3>${list(r.blames, 'Виноватых не назвали.')}</section>
  </div>
  <section><h3>Цитаты</h3>${r.quotes.length ? r.quotes.map((q) =>
    `<a class="quote" href="${r.yt ? yt(r, q.t) : esc(r.src.url)}" target="_blank" rel="noopener"><span class="qt">${!r.yt ? 'Открыть источник' : q.t == null ? 'Открыть ролик' : 'Открыть ролик на ' + mmss(q.t)}</span><q>${esc(q.ru)}</q><span class="orig">${esc(q.orig)}</span></a>`).join('') : '<p class="empty">Цитат не выписали.</p>'}</section>
  <section><h3>Странная деталь</h3>${r.odd ? `<p>${esc(r.odd)}</p>` : '<p class="empty">Ничего странного не заметили.</p>'}</section>
  <section><h3>Оговорки</h3>${r.note ? `<p>${esc(r.note)}</p>` : '<p class="empty">Оговорок нет.</p>'}</section>
  <p class="credit">Фото: ${esc(r.credit.author)}, ${esc(r.credit.license)}${page ? `, <a href="${esc(page)}" target="_blank" rel="noopener">файл на Викискладе</a>` : ''}. <a href="credits.html#${esc(r.id)}">Все авторы фото</a></p>
</div>`;
}

/* ---------- render ---------- */
let listKey = '', tableKey = '';
function render() {
  const st = state, t = st.t, tn = topicName(t);
  document.body.dataset.view = st.v;
  $('#mapview').hidden = $('#list').hidden = topicsEl.hidden = st.v !== 'map';
  $('#tableview').hidden = st.v !== 'table';
  $('#line').textContent = st.v === 'map' ? (narrow.matches ? 'Выстроить' : 'Выстроить в таблицу') : (narrow.matches ? 'На карту' : 'Вернуть на карту');
  if ($('#q').value !== st.q) $('#q').value = st.q;
  $('#r').value = st.r;
  topicsEl.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === t));

  const rows = sorted(), key = [t, st.s, st.d, st.q, st.r].join('|');
  const cnt = [0, 0, 0, 0]; ROWS.forEach((r) => cnt[r.topics[t]]++);
  $('#bigtopic').textContent = tn;
  $('#topicstat').textContent = `Главная тема у ${cnt[3]} из ${ROWS.length}, заметный блок у ${cnt[2]}, упомянули ${cnt[1]}, промолчали ${cnt[0]}`;

  if (key !== listKey) {
    listKey = key;
    const shown = new Set(rows);
    faces.forEach((f) => {
      const s = f.r.topics[t];
      f.el.hidden = !shown.has(f.r);
      f.el.className = 'face s' + s + (f.el.classList.contains('lab') ? ' lab' : '');
      f.el.setAttribute('aria-label', `${f.r.country}, ${f.r.who}. ${tn}: ${s}, ${WORD[s]}`);
    });
    if (!reduced.matches && view.W) { layerEl.classList.add('glide'); setTimeout(() => layerEl.classList.remove('glide'), 500); }
    layoutK = -1; draw();
    $('#listtitle').textContent = `${tn}: ${st.s === 'country' ? 'по алфавиту' : st.d === 'desc' ? 'кто говорил больше всех' : 'кто говорил меньше всех'}`;
    document.querySelectorAll('.seg [data-sort]').forEach((b) => b.setAttribute('aria-pressed', st.s === 'country' ? b.dataset.sort === 'country' : b.dataset.sort === st.d));
    $('#rows').innerHTML = rows.length ? rows.map((r) => { const s = r.topics[t]; return `<li><button type="button" class="row" data-id="${r.id}">
      <img src="${esc(face(r))}" alt="" class="av s${s}" loading="lazy" width="44" height="44"><span class="who"><b>${esc(r.country)}</b><span>${esc(r.who)}</span></span><span class="score"><i class="c${s}">${s}</i><small>${WORD[s]}</small></span></button></li>`; }).join('')
      : `<li class="none">Никого не нашли. <button type="button" class="linkbtn" data-reset>Сбросить поиск и регион</button></li>`;
  }

  if (st.v === 'table' && key !== tableKey) {
    tableKey = key;
    const ar = (on) => on ? `<span class="arr" title="${st.d === 'desc' ? 'от большего к меньшему' : 'от меньшего к большему'}">${st.d === 'desc' ? '3 до 0' : '0 до 3'}</span>` : '';
    $('#hmhead').innerHTML = `<th scope="col" class="cc" aria-sort="${st.s === 'country' ? (st.d === 'asc' ? 'ascending' : 'descending') : 'none'}"><button type="button" data-k="country">Страна и лидер${st.s === 'country' ? `<span class="arr">${st.d === 'asc' ? 'А-Я' : 'Я-А'}</span>` : ''}</button></th>`
      + TOPICS.map((x) => { const on = !st.s && x.id === t; return `<th scope="col" class="tc${x.id === t ? ' cur' : ''}" aria-sort="${on ? (st.d === 'desc' ? 'descending' : 'ascending') : 'none'}"><button type="button" data-k="${x.id}"><span class="vt">${esc(x.name)}</span>${ar(on)}</button></th>`; }).join('')
      + '<th scope="col" class="gc">Коротко</th>';
    $('#hmbody').innerHTML = rows.length ? rows.map((r) => `<tr data-id="${r.id}"><th scope="row" class="cc"><button type="button"><img src="${esc(face(r))}" alt="" width="36" height="36"><span class="who"><b>${esc(r.country)}</b><span>${esc(r.who)}</span></span></button></th>`
      + TOPICS.map((x) => { const s = r.topics[x.id]; return `<td class="c${s}${x.id === t ? ' cur' : ''}" title="${esc(x.name)}: ${WORD[s]}">${s}</td>`; }).join('')
      + `<td class="gc">${esc(r.gist)}</td></tr>`).join('')
      : `<tr><td colspan="15" class="none">Никого не нашли. <button type="button" class="linkbtn" data-reset>Сбросить поиск и регион</button></td></tr>`;
  }
  $('#sortline').innerHTML = `Сортировка ${esc(sortText())}. Показано ${rows.length} из ${ROWS.length}.<span class="long"> Нажмите на заголовок столбца, чтобы сортировать по нему, еще раз - в обратную сторону.</span>`;

  if (st.c && (!card.open || card.dataset.id !== st.c)) {
    fillCard(byId[st.c]); card.dataset.id = st.c; if (!card.open) card.showModal(); card.scrollTop = 0;
  } else if (!st.c && card.open) {
    const was = card.dataset.id;
    card.close();
    const back = opener && opener.isConnected && opener.offsetParent ? opener : document.querySelector(`#rows [data-id="${was}"], #hmbody [data-id="${was}"] button`);
    if (back) back.focus({ preventScroll: narrow.matches }); opener = null;
  }
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-reset]')) go({ q: '', r: '' }, false); });
narrow.addEventListener('change', () => { layoutK = -1; if (!view.moved) fit(); render(); });
render();
