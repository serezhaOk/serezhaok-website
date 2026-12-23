{
/* ───────── Настройки движения ───────── */
const DEF = { lens: .04, zoom: .08, boost: .2, resp: .54, bounce: .16, stagger: 2, bend: .4, smooth: 12, resist: 420, dock: 1, radius: 22, see: 1.8, haze: 14, gap: 1, pace: 460 }; // подобраны заказчиком
const PRESETS = {
  'Спокойно': { ...DEF, lens: .02, zoom: .04, boost: .1, resp: .8, bounce: 0, stagger: 8, bend: .2, smooth: 8 },
  'По умолчанию': DEF,
  'Резво': { ...DEF, lens: .08, zoom: .14, boost: .5, resp: .44, bounce: .28, stagger: 0, bend: 1, smooth: 15, resist: 300, dock: 1.3 },
};
const KEY = 'portfolio-motion-2';
const P = { ...DEF };
try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in DEF) if (Number.isFinite(s[k])) P[k] = s[k]; } catch {}
let slow = false;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ───────── Утилиты ───────── */
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const damp = (a, b, l, dt) => b + (a - b) * Math.exp(-l * dt);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\[(.+?)\]\((https:.+?)\)/g, '<a href="$2">$1</a>');

const DATA = window.PROJECTS, n = DATA.length;
const wrap = i => (i + n) % n;
const KEYS = ['x', 'y', 'w', 'h', 'l', 'r'];
const LAG = { x: .92, y: 1.12, w: 1, h: 1.04, l: .8, r: 1 }; // разная скорость осей даёт дугу вместо прямой

const stage = $('#stage'), home = $('#home'), docs = $('#docs'), tip = $('#tip'), nextHit = $('#nextHit'), dot = $('#dot');
const GL = createGL($('#gl'));
if (!GL) $('#nogl').hidden = false;

/* ───────── Состояние ───────── */
let W = innerWidth, H = innerHeight, mobile = false, G = {};
let mode = 'home', cur = 0, last = -1, openedFrom = -1, homeAmt = 1;
let under = 'home', sceneA = 1;                          // что лежит под текстовой страницей и насколько оно видно
const look = () => mode === 'page' ? under : mode;
const HS = { p: 0, t: 0, v: 0, max: 0 };                   // скролл главной
const PS = { p: 0, t: 0, max: 0, el: null };              // скролл страниц Experience и Contact
const CS = { p: 0, t: 0, v: 0, max: 0, spring: false };    // скролл кейса
let pull = 0, pullV = 0, armed = false, lastInput = 0, lastWheel = -1e4, lastAbs = 0, touching = false, flick = 0;
let nextA = 0, nextG = 0, prevA = 0, lensV = 0;
const dock = { c: 0, on: false, amt: 0, idx: -1, s: [], q: [], base: 0, tipQ: 0, dot: 0, dotA: 0 };

const tiles = DATA.map((d, i) => {
  const hit = document.createElement('a');
  hit.href = '#' + d.slug; hit.setAttribute('aria-label', `${d.title}, ${d.role}`); hit.draggable = false;
  $('#hits').append(hit);
  const cap = document.createElement('span');
  cap.innerHTML = `${esc(d.title)}<i>${esc(d.role)}</i>`; $('#caps').append(cap);
  const zero = () => ({ x: 0, y: 0, w: 0, h: 0, l: 0, r: 0 });
  const t = { i, d, hit, cap, pose: zero(), off: zero(), vel: zero(), delay: 0, a: 1, ghost: 0, hov: 0, over: false, foc: false,
    m: { tex: GL && GL.texture(), color: d.color, ready: 0, ar: 1, loaded: false } };
  hit.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') t.over = true; });
  hit.addEventListener('pointerleave', () => { t.over = false; });
  hit.addEventListener('focus', () => {
    if (!hit.matches(':focus-visible')) return;
    t.foc = true;
    if (mode === 'home') { const g = G.grid[i]; HS.t = i < G.intro.length && HS.t < H * .3 ? HS.t : clamp(g.y - H / 2, 0, HS.max); }
  });
  hit.addEventListener('blur', () => { t.foc = false; });
  hit.addEventListener('click', e => { e.preventDefault(); if (!moved) open(i); });
  return t;
});

/* ───────── Раскладка ───────── */
function layout() {
  W = innerWidth; H = innerHeight; mobile = W < 810;
  // Плитка: две колонки, правая сдвинута вниз, у каждой карточки своя ширина и край
  const cw = mobile ? W * .96 : Math.min(W * .76, 1360), gap = cw * (mobile ? .045 : .05), col = (cw - gap) / 2;
  // Текст стоит вверху, всё остальное начинается под ним
  const text = $('.intro'), textY = mobile ? 92 : clamp(H * .15, 96, 150), low = textY + text.offsetHeight + (mobile ? 36 : clamp(H * .07, 40, 72));
  text.style.top = textY + 'px';
  const first = Math.max(H * .9, low + H * .3), y = [first, first + (mobile ? 90 : col * .34)], grid = [];
  DATA.forEach((d, i) => {
    const c = i % 2, w = col * (mobile ? mix(d.f, 1, .4) : d.f), h = w / d.ar, x0 = W / 2 - cw / 2 + c * (col + gap);
    const x = x0 + (d.side < 0 ? 0 : d.side > 0 ? col - w : (col - w) / 2) + w / 2;
    grid.push({ x, y: y[c] + h / 2, w, h });
    y[c] += h + (mobile ? 78 : 118);
  });
  // Первый экран: под текстом пять превью свободным рядом. Доли: центр по x, отступ верха от начала ряда, ширина
  const F = mobile
    ? [[.25, 0, .42], [.75, .05, .4], [.2, .25, .32], [.7, .3, .42], [.4, .46, .3]]
    : [[.14, .03, .19], [.69, .08, .17], [.335, .17, .13], [.88, 0, .15], [.505, .02, .15]];
  const intro = F.map(([x, up, w], i) => { const h = Math.min(w * W / DATA[i].ar, H * (mobile ? .22 : .36)); return { x: x * W, y: low + up * H + h / 2, w: h * DATA[i].ar, h }; });
  const caseW = mobile ? W - 32 : Math.min(1040, W - 260);
  const foot = Math.max(...y) + 140;
  G = { grid, intro, low, caseW, foot, top: mobile ? 72 : 92 };
  $('footer', home).style.top = foot + 'px';
  HS.max = foot + $('footer', home).offsetHeight - H;
  HS.t = clamp(HS.t, 0, HS.max); HS.p = clamp(HS.p, 0, HS.max);
  // Столбик слева, на телефоне — лента снизу
  if (mobile) { dock.pitch = Math.min(40, (W - 24) / n); dock.size = dock.pitch - 3; dock.start = (W - dock.pitch * n) / 2; dock.edge = H - 80; } // под лентой стоит меню
  else { dock.pitch = Math.min(46, (H - 118) / n); dock.size = dock.pitch - 6; dock.start = Math.max(76, (H - dock.pitch * n) / 2); dock.edge = 24; }
  document.documentElement.style.setProperty('--cw', caseW + 'px');
  for (const d of docCache.values()) sizeDoc(d);
  if (mode === 'case') measure();
  Proc.layout(W, H); if (PS.el) PS.max = pageMax(PS.el);
}
const heroH = i => Math.min(G.caseW / clamp(tiles[i].m.ar0 || 1.4, 1.3, 1.78), H * (mobile ? .6 : .7));

/* Dock: рядом с курсором превью растут и раздвигают соседей, точка под курсором стоит на месте */
function solveDock() {
  const u = clamp((dock.c - dock.start) / dock.pitch - .5, -.5, n - .5), gap = dock.pitch - dock.size;
  let q = 0, at = 0;
  for (let j = 0; j < n; j++) {
    const s = dock.size * (1 + P.dock * (mobile ? 1.5 : 1) * dock.amt * Math.exp(-(((j - u) / 1.35) ** 2)));
    dock.s[j] = s; dock.q[j] = q + (s + gap) / 2;
    if (u + .5 >= j && u + .5 <= j + 1) at = q + (u + .5 - j) * (s + gap);
    q += s + gap;
  }
  const shift = dock.start + (u + .5) * dock.pitch - at;
  for (let j = 0; j < n; j++) dock.q[j] += shift;
  dock.idx = clamp(Math.round(u), 0, n - 1);
}
function slot(i) {
  const s = dock.s[i], q = dock.q[i];
  const r = Math.min(P.radius, s * .16);
  return mobile ? { x: q, y: dock.edge - s / 2, w: s, h: s, l: 0, r } : { x: dock.edge + s / 2, y: q, w: s, h: s, l: 0, r };
}
function homePose(i) {
  const g = G.grid[i], a = { x: g.x, y: g.y - HS.p, w: g.w, h: g.h, l: 1, r: P.radius };
  const b = G.intro[i];
  if (!b) return a;
  const t = smooth(clamp((HS.p / H - i * .05) / .8)), k = (i % 3 + 1) * 7 * (1 - t);
  return { x: mix(b.x + mouse.x * k, a.x, t), y: mix(b.y - HS.p * .3 + mouse.y * k, a.y, t), w: mix(b.w, a.w, t), h: mix(b.h, a.h, t), l: 1, r: P.radius };
}
const pullShift = () => Math.sign(pullV) * H * .2 * (1 - Math.exp(-1.6 * Math.abs(pullV) / P.resist)) / .8; // чем дальше, тем туже
const caseY = () => G.top - CS.p - pullShift();
const heroPose = (i, top, g = 1) => ({ x: W / 2, y: top + heroH(i) * g / 2, w: G.caseW * g, h: heroH(i) * g, l: 0, r: P.radius });
// под текстовой страницей превью стоят где стояли и просто гаснут
const target = i => look() === 'home' ? homePose(i) : i === cur ? heroPose(i, caseY()) : slot(i);
const nextPose = () => heroPose(wrap(cur + 1), caseY() + docH(cur), .84 + .16 * nextG);

/* Та же линза, что в шейдере, — для подписей и зон клика */
// на телефоне изгиб от скролла еле заметен: экран мал, и полный выглядит слишком сильным
const lensNow = (q = mobile ? .12 : 1) => ({ k: P.lens + P.boost * lensV * q, z: P.zoom * lensV * q, R: Math.hypot(W, H) / 2 });
function bendPt(x, y, l, L) {
  x -= W / 2; y -= H / 2;
  const r2 = (x * x + y * y) / (L.R * L.R), f = mix(1, (1 - L.z) * (1 + L.k * r2 / (1 + .25 * r2)), l);
  return [x * f + W / 2, y * f + H / 2];
}

/* ───────── Документы кейсов ───────── */
const docCache = new Map();
let mounted = [];
const seen = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting && !calm.matches) e.target.play().catch(() => {}); else e.target.pause();
}));
const grown = new ResizeObserver(() => { for (const d of docCache.values()) if (d.el.isConnected) d.h = d.el.offsetHeight; if (mode === 'case') measure(); });
function makeDoc(i) {
  if (docCache.has(i)) return docCache.get(i);
  const p = DATA[i], el = document.createElement('article');
  el.className = 'doc'; el.tabIndex = -1;
  const img = m => m.v
    ? `<video muted loop playsinline preload="none" poster="${m.src}" src="${m.v}" style="aspect-ratio:${m.ar}"></video>`
    : `<img alt="" decoding="async" src="${m.src}" style="aspect-ratio:${m.ar}">`;
  const B = { h2: b => `<h2>${esc(b.text)}</h2>`, h3: b => `<h3>${esc(b.text)}</h3>`, p: b => `<p class="t">${rich(b.text)}</p>`,
    list: b => `<ul>${b.items.map(x => `<li>${rich(x)}</li>`).join('')}</ul>`,
    media: b => `<div class="m c${b.cols}" style="grid-template-columns:repeat(${b.cols},minmax(0,1fr))">${b.items.map(img).join('')}</div>` };
  el.innerHTML = `<div class="hero"></div><div class="body"><h1>${esc(p.title)}</h1><p class="role">${esc(p.role)}</p>`
    + (p.draft ? '<p class="draft">Draft page: text and images are placeholders from existing cases.</p>' : '')
    + (p.meta.length ? `<dl>${p.meta.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : '')
    + p.blocks.map(b => B[b.t](b)).join('')
    + `<div class="next"><span>Next project</span><i></i></div></div>`;
  [...$('.body', el).children].forEach((c, k) => c.style.setProperty('--n', Math.min(k, 6)));
  el.querySelectorAll('video').forEach(v => { v.muted = true; seen.observe(v); });
  const d = { i, el, h: 0, y: 0 };
  docCache.set(i, d); sizeDoc(d); grown.observe(el);
  return d;
}
function sizeDoc(d) { $('.hero', d.el).style.height = heroH(d.i) + (mobile ? 24 : 36) + 'px'; if (d.el.isConnected) d.h = d.el.offsetHeight; }
const docH = i => docCache.get(i)?.h || H;
function measure() { CS.max = Math.max(0, G.top + docH(cur) - H * (mobile ? .74 : .8)); if (!CS.spring) CS.t = clamp(CS.t, 0, CS.max); }
/* Держим в DOM три кейса подряд: прошлый, текущий, следующий — поэтому переход бесшовный */
function mount(fresh) {
  const want = [wrap(cur - 1), cur, wrap(cur + 1)];
  for (const d of mounted) if (!want.includes(d.i) || fresh) { const e = d.el; if (fresh) leave(e); else e.remove(); }
  mounted = want.map(makeDoc);
  for (const d of mounted) {
    const el = d.el;
    clearTimeout(el.bye); el.classList.remove('out');
    if (fresh) el.classList.add('pre');
    docs.append(el); d.h = el.offsetHeight; el.inert = d.i !== cur;
    if (fresh) { el.offsetWidth; el.classList.remove('pre'); }
  }
  measure();
}
function leave(el) { // уходящий текст гаснет копией, чтобы сам документ можно было сразу открыть снова
  const r = el.getBoundingClientRect();
  if (r.bottom > 0 && r.top < H) {
    const c = el.cloneNode(true); c.inert = true; c.querySelectorAll('video').forEach(v => v.removeAttribute('src'));
    docs.append(c); c.offsetWidth; c.classList.add('out'); setTimeout(() => c.remove(), 220);
  }
  el.remove();
}

/* ───────── Переходы ───────── */
/* Цель меняется мгновенно, а разница «где был — куда надо» затухает пружиной.
   Поэтому переход можно прервать в любой момент, а скролл не отстаёт. */
function retarget(change, delay = () => 0) {
  const from = tiles.map(t => ({ ...t.pose }));
  if (mode === 'home') { // то, что за экраном, стартует от его края, а не издалека
    const L = lensNow();
    from.forEach((p, i) => {
      const y = bendPt(p.x, p.y, p.l, L)[1];
      if (y < -p.h / 2 - 20 || y > H + p.h / 2 + 20) Object.assign(p, { y: y < 0 ? -p.h / 2 : H + p.h / 2, l: 0 });
    });
  }
  const hidden = mode === 'page' && sceneA < .05;
  change(); solveDock();
  if (hidden) { // сцена погашена: ставим всё сразу на места, проявится уже там
    for (const t of tiles) { t.pose = { ...target(t.i) }; t.delay = 0; for (const k of KEYS) t.off[k] = t.vel[k] = 0; }
    return;
  }
  tiles.forEach((t, i) => {
    const to = target(i);
    for (const k of KEYS) t.off[k] = from[i][k] - to[k];
    t.delay = calm.matches || Math.hypot(t.vel.x, t.vel.y) > 60 ? 0 : delay(i);
  });
}
const rank = (c, o = c < 0 ? { x: W / 2, y: H / 2 } : { ...tiles[c].pose }) => { // очередь вылета: ближние к выбранному раньше
  const d = tiles.map((t, i) => [Math.hypot(t.pose.x - o.x, t.pose.y - o.y), i]).sort((a, b) => a[0] - b[0]);
  const r = []; d.forEach(([, i], k) => r[i] = k); return i => r[i] * P.stagger / 1000;
};
function stopScroll() { pull = pullV = flick = 0; armed = false; CS.v = 0; CS.spring = false; }
function open(i, quiet) {
  if (mode === 'case' && i === cur) { CS.t = 0; pull = 0; return; }
  const fromHome = mode === 'home';
  openedFrom = fromHome ? i : mode === 'page' ? -1 : openedFrom;
  retarget(() => { closePage(); last = fromHome ? -1 : cur; mode = 'case'; cur = i; stopScroll(); CS.p = CS.t = 0; mount(true); nextA = nextG = prevA = 0; }, fromHome ? rank(i) : undefined);
  sync(quiet);
  if (!quiet) docCache.get(i).el.focus({ preventScroll: true });
}
function goHome(quiet) {
  if (mode === 'home') { HS.t = 0; return; }
  const page = mode === 'page', c = page ? -1 : cur;
  retarget(() => {
    closePage();
    if (!page && cur !== openedFrom) HS.p = HS.t = clamp(G.grid[cur].y - H / 2, 0, HS.max);
    last = c; mode = 'home'; stopScroll(); mounted.forEach(d => leave(d.el)); mounted = []; dock.on = false;
  }, rank(c));
  sync(quiet);
  if (!page) tiles[last].hit.focus({ preventScroll: true });
}
const pageMax = el => el === Proc.el ? Proc.length(P) : Math.max(0, el.offsetHeight - H);
let fly = null;                                              // перелёт по Process к выбранному шагу
Proc.travel = (k, ms) => { flick = 0; const t = k * P.pace; if (calm.matches) PS.p = PS.t = t; else fly = { from: PS.p, to: t, ms, t: 0 }; lastInput = performance.now(); };
function openPage(name, quiet) {
  const el = $('#page-' + name);
  if (PS.el === el) { PS.t = 0; return; }
  if (mode === 'page') closePage();
  else { under = mode; mode = 'page'; pull = flick = 0; mounted.forEach(d => leave(d.el)); mounted = []; dock.on = false; }
  PS.el = el; PS.p = PS.t = 0; PS.max = pageMax(el); fly = null; if (el === Proc.el) Proc.open();
  el.style.transform = ''; el.inert = false; el.offsetWidth; el.classList.add('on'); clock.in = 0;
  sync(quiet); if (!quiet) el.focus({ preventScroll: true });
}
function closePage() { if (PS.el) { PS.el.classList.remove('on'); PS.el.inert = true; PS.el = null; } }
/* Дотянули конец кейса: следующая обложка уже на экране, просто становится текущей */
function commit(dir) {
  const old = cur, to = wrap(cur + dir), s = CS.p + pullShift(), np = nextPose(), op = heroPose(cur, caseY());
  const jump = dir > 0 ? -docH(old) : docH(to);
  cur = to; last = old; pull = pullV = 0; flick = 0; armed = false;
  mount(false);
  CS.p = s + jump; CS.t = dir > 0 ? 0 : CS.max; CS.v = 0; CS.spring = true; prevA = dir > 0 ? 1 : 0;
  const a = tiles[to], b = tiles[old];
  const put = (t, pose) => { const g = target(t.i); for (const k of KEYS) { t.off[k] = pose[k] - g[k]; t.vel[k] = 0; } t.pose = { ...pose }; t.delay = 0; };
  a.ghost = 1; a.a = 1;
  if (dir > 0) {
    put(a, np); put(b, { ...op, y: Math.max(op.y, -op.h / 2 - 10) }); nextA = 0; nextG = 0;
  } else {
    put(a, heroPose(to, caseY())); put(b, slot(old)); b.a = b.ghost; nextA = 1; nextG = 1;
  }
  sync(true);
}
function sync(quiet) {
  const c = mode === 'case', page = PS.el ? PS.el.id.slice(5) : '', slug = c ? DATA[cur].slug : page;
  document.body.classList.toggle('case', c); home.inert = mode !== 'home'; $('#hits').inert = !!page;
  for (const a of menu.links) a.dataset.go === (page || 'work') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  Like.show(c ? DATA[cur] : null);
  document.title = slug ? `${c ? DATA[cur].title : page[0].toUpperCase() + page.slice(1)} — portfolio motion prototype` : 'Portfolio motion prototype';
  if (location.hash.slice(1) === slug) return;
  try { if (quiet) location.replace('#' + slug); else location.hash = slug; } catch {}
}
addEventListener('hashchange', () => {
  const h = location.hash.slice(1), i = DATA.findIndex(d => d.slug === h);
  if (i >= 0) { if (mode !== 'case' || i !== cur) open(i, true); }
  else if (PAGES.includes(h)) { if (PS.el?.id !== 'page-' + h) openPage(h, true); }
  else if (mode !== 'home') goHome(true);
});

/* ───────── Ввод ───────── */
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
function scrollBy(dy, fresh) {
  const now = performance.now(); lastInput = now;
  if (mode !== 'case') { fly = null; const S = mode === 'home' ? HS : PS; S.t = clamp(S.t + dy, 0, S.max); return; }
  if (fresh) {
    if (CS.spring) { CS.spring = false; CS.v = 0; CS.t = clamp(CS.p, 0, CS.max); }
    // тянуть край можно только новым жестом: инерция прошлого сюда не проходит
    armed = (dy > 0 && CS.p > CS.max - 6) || (dy < 0 && CS.p < 6);
  }
  if (CS.spring) return;
  if (pull && Math.sign(dy) !== Math.sign(pull)) { const s = Math.sign(pull); pull += dy; if (Math.sign(pull) !== s) pull = 0; return; }
  const t = CS.t + dy; CS.t = clamp(t, 0, CS.max);
  if (armed) { pull += t - CS.t; if (Math.abs(pull) >= P.resist) commit(Math.sign(pull)); }
}
addEventListener('wheel', e => {
  if (e.target.closest?.('#tune') || e.ctrlKey) return;
  e.preventDefault();
  const dy = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? H : 1), a = Math.abs(dy);
  // новый жест: была пауза или инерция затухла и снова ускорилась
  // время берём из события: просевший кадр не должен сойти за паузу
  const fresh = e.timeStamp - lastWheel > 150 || (lastAbs < 12 && a > lastAbs * 3 + 12);
  lastAbs = a; lastWheel = e.timeStamp; scrollBy(dy, fresh);
}, { passive: false });

const inDock = (x, y) => mode === 'case' && (mobile
  ? y > dock.edge - dock.size - 14 && y < dock.edge + 14
  : x < dock.edge + dock.size * (dock.amt > .3 ? 1 + P.dock : 1) + 14 && y > dock.start - 12 && y < dock.start + dock.pitch * n + 12);
let moved = false, down = null, scrub = false;
const onDown = e => {
  moved = false;
  if (e.pointerType === 'mouse') return;
  down = { id: e.pointerId, y: e.clientY, x: e.clientX, y0: e.clientY, x0: e.clientX, t: e.timeStamp, v: 0 }; flick = 0;
  if (inDock(e.clientX, e.clientY)) { scrub = true; dock.on = true; dock.c = mobile ? e.clientX : e.clientY; }
  else { touching = true; armed = false; }
};
$('#pages').addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
stage.addEventListener('pointerdown', onDown); $('#pages').addEventListener('pointerdown', onDown);
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') {
    mouse.tx = e.clientX / W - .5; mouse.ty = e.clientY / H - .5;
    const on = inDock(e.clientX, e.clientY) && !e.target.closest?.('aside,#menu,#logo,#likeBtn');
    dock.on = on; if (on) dock.c = mobile ? e.clientX : e.clientY;
    stage.style.cursor = on ? 'pointer' : '';
    return;
  }
  if (!down || e.pointerId !== down.id) return;
  if (Math.hypot(e.clientX - down.x0, e.clientY - down.y0) > 8) moved = true;
  if (scrub) { dock.c = mobile ? e.clientX : e.clientY; return; }
  if (!moved) return;
  const dy = down.y - e.clientY, dt = Math.max(1, e.timeStamp - down.t);
  down.v = mix(down.v, dy / dt, .5);
  scrollBy(dy * (armed ? 2 : 1), !down.go); down.go = true;
  down.y = e.clientY; down.t = e.timeStamp;
});
const up = e => {
  if (!down || e.pointerId !== down.id) return;
  if (scrub) { solveDock(); if (e.type === 'pointerup') open(dock.idx); dock.on = false; moved = true; }
  else if (moved && !armed && e.timeStamp - down.t < 60) flick = down.v * 1000;
  touching = scrub = false; down = null;
};
addEventListener('pointerup', up); addEventListener('pointercancel', up);
document.documentElement.addEventListener('pointerleave', () => { dock.on = false; });
stage.addEventListener('click', e => { // в столбике выбирает курсор, а не попадание в картинку
  if (moved) { e.preventDefault(); e.stopPropagation(); return; }
  if (e.detail && inDock(e.clientX, e.clientY)) { e.preventDefault(); e.stopPropagation(); solveDock(); open(dock.idx); }
}, true);
nextHit.addEventListener('click', e => { e.preventDefault(); if (mode === 'case') commit(1); });
$('#logo').addEventListener('click', e => { e.preventDefault(); goHome(); });

docs.addEventListener('focusin', e => {
  if (e.target.matches('.doc') || !e.target.matches(':focus-visible')) return;
  const r = e.target.getBoundingClientRect(); if (r.top < 80 || r.bottom > H - 80) CS.t = clamp(CS.p + r.top - H / 2, 0, CS.max);
});
addEventListener('keydown', e => {
  if (e.target.closest?.('#tune') || e.metaKey || e.ctrlKey || e.altKey) return;
  const S = mode === 'home' ? HS : PS, go = { ArrowDown: 110, ArrowUp: -110, PageDown: H * .85, PageUp: -H * .85, Home: -1e6, End: 1e6 }[e.key]
    ?? (e.key === ' ' && !e.target.closest?.('a,button') ? H * (e.shiftKey ? -.85 : .85) : 0);
  if (Math.abs(go) === 1e6) { if (mode !== 'case') S.t = go > 0 ? S.max : 0; else { stopScroll(); CS.t = go > 0 ? CS.max : 0; } e.preventDefault(); }
  else if (go) { e.preventDefault(); scrollBy(go, !e.repeat); }
  else if (e.key === 'Escape' && mode !== 'home') goHome();
  else if (mode === 'case') {
    if (e.key === 'ArrowRight') open(wrap(cur + 1));
    if (e.key === 'ArrowLeft') open(wrap(cur - 1));
  }
});
addEventListener('resize', () => { layout(); tiles.forEach(t => { for (const k of KEYS) t.off[k] = 0; }); });

/* ───────── Кадр ───────── */
function spring(t, dt) {
  if (t.delay > 0) { t.delay -= dt; return; }
  if (calm.matches) { for (const k of KEYS) t.off[k] = t.vel[k] = 0; return; }
  for (const k of KEYS) {
    const w = 2 * Math.PI / (P.resp * LAG[k]), c = 2 * (1 - P.bounce) * w;
    for (let left = dt; left > 1e-6; left -= 1 / 240) {
      const s = Math.min(left, 1 / 240);
      t.vel[k] += (-w * w * t.off[k] - c * t.vel[k]) * s; t.off[k] += t.vel[k] * s;
    }
  }
}
const BAR = { tex: tiles[0].m.tex, color: [255, 255, 255], ready: 0, ar: 1 };
let prev = performance.now(), sig = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min((now - prev) / 1000, .05); prev = now;
  if (real > 0) step(real * (slow ? .2 : 1), now);
}
function step(dt, now) {
  /* скролл */
  if (flick) { const d = flick * dt; flick = Math.abs(flick) < 20 ? 0 : flick * Math.exp(-2.6 * dt); if (mode !== 'case') { const S = mode === 'home' ? HS : PS; S.t = clamp(S.t + d, 0, S.max); } else if (!CS.spring) CS.t = clamp(CS.t + d, 0, CS.max); }
  const lam = touching || flick ? 40 : P.smooth, was = HS.p;
  if (mode === 'home') HS.p = damp(HS.p, HS.t, lam, dt);
  if (fly) { fly.t += dt * 1000 / fly.ms; const e = fly.t < .5 ? 4 * fly.t ** 3 : 1 - (2 - 2 * fly.t) ** 3 / 2; PS.p = PS.t = fly.t >= 1 ? fly.to : mix(fly.from, fly.to, e); if (fly.t >= 1) fly = null; }
  if (PS.el === Proc.el) { PS.p = damp(PS.p, PS.t, lam, dt); Proc.frame(PS.p, dt, mouse, P, calm.matches); }
  else if (PS.el) { PS.p = damp(PS.p, PS.t, lam, dt); PS.el.style.transform = `translate3d(0,${-PS.p}px,0)`; if (PS.el.id === 'page-contact') clock.draw(dt); }
  menu.step(dt);
  // на телефоне имя лежало бы поверх текста, поэтому видно только у верха страницы
  $('#logo').classList.toggle('away', mobile && PS.el !== Proc.el && (mode === 'home' ? HS.p : mode === 'case' ? CS.p : PS.p) > 24);
  const speed = 1 - Math.exp(-Math.abs(HS.p - was) / dt / 1500);
  lensV = damp(lensV, speed, speed > lensV ? 12 : 4.5, dt); // прогибается быстро, расправляется медленнее
  if (calm.matches) lensV = 0;
  if (CS.spring) {
    const w = 2 * Math.PI / (calm.matches ? .05 : P.resp * 1.25);
    for (let left = dt; left > 1e-6; left -= 1 / 240) { const s = Math.min(left, 1 / 240); CS.v += (w * w * (CS.t - CS.p) - 2 * w * CS.v) * s; CS.p += CS.v * s; }
    if (Math.abs(CS.t - CS.p) < .3 && Math.abs(CS.v) < 5) { CS.p = CS.t; CS.v = 0; CS.spring = false; }
  } else CS.p = damp(CS.p, CS.t, lam, dt);
  if (pull && !touching && now - lastInput > 220) { pull = damp(pull, 0, 9, dt); if (Math.abs(pull) < .5) pull = 0; }
  pullV = damp(pullV, pull, touching ? 40 : 16, dt);
  nextG = damp(nextG, clamp(pullV / P.resist), 14, dt);
  sceneA = damp(sceneA, mode === 'page' ? 0 : 1, mode === 'page' ? 13 : 6, dt);
  homeAmt = damp(homeAmt, mode === 'home' ? 1 : 0, mode === 'home' ? 6 : 14, dt);
  mouse.x = damp(mouse.x, calm.matches ? 0 : mouse.tx, 5, dt); mouse.y = damp(mouse.y, calm.matches ? 0 : mouse.ty, 5, dt);

  /* столбик */
  const foc = mode === 'case' ? tiles.findIndex(t => t.foc) : -1;
  if (foc >= 0 && !dock.on) dock.c = dock.start + (foc + .5) * dock.pitch;
  dock.amt = damp(dock.amt, dock.on || foc >= 0 ? 1 : 0, 14, dt); if (dock.amt < .001) dock.amt = 0;
  solveDock();

  /* позы */
  const L = lensNow();
  for (const t of tiles) {
    spring(t, dt);
    const g = target(t.i); for (const k of KEYS) t.pose[k] = g[k] + t.off[k];
    t.pose.w = Math.max(1, t.pose.w); t.pose.h = Math.max(1, t.pose.h); t.pose.l = clamp(t.pose.l);
    t.hov = damp(t.hov, mode === 'home' && (t.over || t.foc) ? 1 : 0, 9, dt);
    t.a = damp(t.a, 1, 10, dt);
    // открытый проект остаётся в столбике, его место отмечает точка
    const inCase = look() === 'case', far = inCase ? clamp(Math.hypot(t.pose.x - slot(t.i).x, t.pose.w - dock.s[t.i]) / 120) : 0;
    t.ghost = inCase ? (t.i === cur ? damp(t.ghost, 1, 7, dt) : Math.min(Math.max(t.ghost, damp(t.ghost, .35, 7, dt)), far)) : damp(t.ghost, 0, 14, dt);
    if (t.ghost < .004) t.ghost = 0;
    if (t.m.loaded) t.m.ready = damp(t.m.ready, 1, 7, dt);
  }
  dock.dot = dock.dotA < .02 || Math.abs(cur - dock.dot) > n - 2 || calm.matches ? cur : damp(dock.dot, cur, 12, dt);
  dock.dotA = damp(dock.dotA, mode === 'case' ? 1 : 0, mode === 'case' ? 7 : 14, dt);
  if (!CS.spring) prevA = damp(prevA, pullV < -1 ? 1 : 0, pullV < -1 ? 14 : 5, dt); // хвост прошлого кейса виден, только пока к нему тянутся
  if (mode === 'case') nextA = damp(nextA, 1, CS.p > CS.max - H ? 5 : 30, dt);

  paint(L, now); dom(L);
}
const onScreen = p => p.y + p.h > -80 && p.y - p.h < H + 80;
function paint(L) {
  if (!GL) return;
  GL.canvas.style.opacity = sceneA > .995 ? 1 : sceneA;
  const inCase = look() === 'case', shown = sceneA > .004;
  for (const t of tiles) if (t.vid) {
    const vis = shown && t.pose.w > 90 && onScreen(t.pose) && !calm.matches;
    if (vis && t.vid.paused) t.vid.play().catch(() => {}); else if (!vis && !t.vid.paused) t.vid.pause();
    if (vis && t.vid.readyState > 2 && t.vid.currentTime !== t.vt) { t.vt = t.vid.currentTime; GL.upload(t.m.tex, t.vid); t.m.ar = t.vid.videoWidth / t.vid.videoHeight; }
  }
  if (!shown) return;
  GL.begin(W, H, L);
  const put = t => {
    const p = t.pose, l = p.l;
    if (l < .5 && !onScreen(p)) return;
    const cap = .3 * Math.min(p.w, p.h), b = .028 * P.bend * (calm.matches ? 0 : 1);
    const bx = clamp(t.vel.x * b, -cap, cap), by = clamp(t.vel.y * b, -cap, cap), s = 1 + .015 * t.hov;
    GL.draw({ ...p, w: p.w * s, h: p.h * s }, t.m, t.a, 1 + .05 * t.hov, t.foc && (mode === 'home' || t.i !== cur) ? 1 : 0, bx, by);
  };
  const ghosts = () => { for (const t of tiles) if (t.ghost) GL.draw(slot(t.i), t.m, t.ghost); };
  const rest = tiles.filter(t => (inCase ? t.i !== cur : t.i !== last)).sort((a, b) => b.pose.w - a.pose.w);
  const top = tiles[inCase ? cur : last];
  if (inCase && nextA > .01) { const p = nextPose(); if (onScreen(p)) GL.draw(p, tiles[wrap(cur + 1)].m, nextA); }
  if (mobile && inCase) {
    put(top); rest.filter(t => t.pose.w > dock.size * 3).forEach(put);
    const bh = H - dock.edge + dock.size + 12; GL.draw({ x: W / 2, y: H - bh / 2, w: W + 4, h: bh + 4, l: 0, r: 0 }, BAR, 1 - homeAmt);
    ghosts(); rest.filter(t => t.pose.w <= dock.size * 3).forEach(put);
  } else { ghosts(); rest.forEach(put); if (top) put(top); }
}
function dom(L) {
  /* главная */
  home.style.visibility = homeAmt < .01 ? 'hidden' : '';
  if (homeAmt >= .01) {
    home.style.opacity = homeAmt; home.style.transform = `translate3d(0,${-HS.p}px,0)`;
    const k = clamp(HS.p / (H * .34)); $('.intro').style.opacity = 1 - k; $('.intro').style.scale = 1 - .12 * k;
  }
  /* подписи и зоны клика проходят через ту же линзу */
  for (const t of tiles) {
    const p = t.pose, x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, y0 = p.y - p.h / 2, y1 = p.y + p.h / 2;
    const a = bendPt(x0, y1 + 10, p.l, L), b = bendPt(x1, y1 + 10, p.l, L);
    const g = G.intro[t.i] ? Math.max(smooth(clamp(HS.p / (H * .85) * 1.4 - .4)), t.hov) : 1, o = homeAmt * homeAmt * g;
    const vis = o > .01 && a[1] < H + 40 && a[1] > -80;
    t.cap.style.visibility = vis ? '' : 'hidden';
    if (vis) {
      t.cap.style.opacity = o;
      t.cap.style.transform = `translate(${a[0]}px,${a[1]}px) rotate(${Math.atan2(b[1] - a[1], b[0] - a[0])}rad) scale(${Math.hypot(b[0] - a[0], b[1] - a[1]) / p.w})`;
    }
    const q = [bendPt(x0, y0, p.l, L), bendPt(x1, y0, p.l, L), a, b, bendPt(p.x, y0, p.l, L), bendPt(p.x, y1, p.l, L)];
    const X = q.map(v => v[0]), Y = q.map(v => v[1]), l = Math.min(...X), tp = Math.min(...Y);
    t.hit.style.transform = `matrix(${(Math.max(...X) - l) / 100},0,0,${(Math.max(...Y) - tp) / 100},${l},${tp})`;
    t.hit.style.pointerEvents = mode === 'case' ? 'none' : '';
  }
  /* кейс */
  if (mode === 'case') {
    const y = caseY(), [a, b, c] = mounted;
    const set = (d, v, o) => { d.el.style.transform = `translate3d(0,${v}px,0)`; d.el.style.opacity = o; d.el.style.visibility = v > H || v + d.h < 0 ? 'hidden' : ''; };
    set(a, y - a.h, prevA); set(b, y, 1); set(c, y + b.h, nextA);
    b.el.style.setProperty('--pull', clamp(pullV / P.resist).toFixed(3));
    const p = nextPose(); nextHit.hidden = p.y - p.h / 2 > H;
    nextHit.style.transform = `matrix(${p.w / 100},0,0,${p.h / 100},${p.x - p.w / 2},${p.y - p.h / 2})`;
  } else nextHit.hidden = true;
  /* точка у открытого проекта: сбоку, на телефоне снизу */
  dot.style.visibility = dock.dotA > .02 ? '' : 'hidden';
  if (dock.dotA > .02) {
    const j = Math.floor(dock.dot), q = mix(dock.q[j], dock.q[Math.min(j + 1, n - 1)], dock.dot - j);
    dot.style.opacity = dock.dotA;
    dot.style.transform = mobile ? `translate(${q}px,${dock.edge + 7}px)` : `translate(${dock.edge / 2}px,${q}px)`;
  }
  /* название у столбика */
  const on = mode === 'case' && dock.amt > .35;
  if (on) {
    const i = dock.idx, s = slot(i);
    if (tip.dataset.i !== String(i)) { tip.dataset.i = i; $('b', tip).textContent = DATA[i].title; $('span', tip).textContent = DATA[i].role; tip.w = tip.offsetWidth; tip.h = tip.offsetHeight; }
    const q = mobile ? clamp(s.x - tip.w / 2, 10, W - tip.w - 10) : s.y - tip.h / 2;
    dock.tipQ = tip.classList.contains('on') ? mix(dock.tipQ, q, .35) : q;
    const e = mobile ? dock.edge - dock.size * (1 + P.dock * 1.5) - tip.h - 12 : dock.edge + s.w + 12;
    tip.style.transform = mobile ? `translate(${dock.tipQ}px,${e}px)` : `translate(${e}px,${dock.tipQ}px)`;
  }
  tip.classList.toggle('on', on);
}

/* ───────── Меню ───────── */
/* У баббла пружинят два края. Передний быстрее заднего, поэтому на лету он вытягивается, как капля */
const PAGES = ['process', 'experience', 'contact']; // experience в меню нет, открывается по адресу
const menu = { links: [...document.querySelectorAll('#menu a')], el: $('#bubble'), on: false, a: 0, b: 0, va: 0, vb: 0, ta: 0, tb: 0,
  to(link) {
    if (!link) { this.on = false; this.el.classList.remove('on'); return; }
    const a = link.offsetLeft, b = a + link.offsetWidth;
    this.dir = a >= this.ta ? 1 : -1; this.ta = a; this.tb = b;
    if (!this.on || calm.matches) { this.a = a; this.b = b; this.va = this.vb = 0; } // первый ховер: появляется на месте
    this.on = true; this.el.classList.add('on');
  },
  step(dt) {
    for (let left = Math.min(dt, .05); left > 1e-6; left -= 1 / 240) {
      const s = Math.min(left, 1 / 240), f = 2 * Math.PI / .3, q = 2 * Math.PI / .42, wa = this.dir > 0 ? q : f, wb = this.dir > 0 ? f : q;
      this.va += (wa * wa * (this.ta - this.a) - 1.44 * wa * this.va) * s; this.a += this.va * s;
      this.vb += (wb * wb * (this.tb - this.b) - 1.44 * wb * this.vb) * s; this.b += this.vb * s;
    }
    const w = Math.max(44, this.b - this.a), key = this.a.toFixed(1) + w.toFixed(1);
    if (key !== this.key) { this.key = key; this.el.style.transform = `translateX(${this.a}px)`; this.el.style.width = w + 'px'; }
  } };
for (const a of menu.links) {
  a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') menu.to(a); });
  a.addEventListener('click', e => {
    e.preventDefault(); const go = a.dataset.go;
    if (go !== 'work') openPage(go); else if (mode === 'home') HS.t = H * .96; else goHome();
  });
}
$('#menu').addEventListener('pointerleave', () => menu.to(null));

/* ───────── Experience и Contact ───────── */
$('#jobs').innerHTML = window.JOBS.map((j, k) => `<li style="--d:${.28 + Math.min(k, 6) * .05}s"><time>${esc(j.dates)}</time><div><h2>${j.url ? `<a href="${esc(j.url)}">${esc(j.company)}</a>` : esc(j.company)}</h2><span>${esc(j.role)}</span></div><div><p>${esc(j.text)}</p>${j.about ? `<p class="dim">${esc(j.about)}</p>` : ''}</div></li>`).join('');
$('#more').innerHTML = window.MORE.map(s => `<section><h2>${esc(s.title)}</h2>${s.items.map(x => `<p>${rich(x)}</p>`).join('')}</section>`).join('');
$('#ticks').innerHTML = Array.from({ length: 12 }, (_, k) => `<line x1="100" y1="10" x2="100" y2="${k % 3 ? 13 : 18}" transform="rotate(${k * 30} 100 100)"/>`).join('');
const clock = { in: 0, zone: new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }),
  draw(dt) {
    this.in = calm.matches ? 1 : damp(this.in, 1, 3.4, dt); // при открытии стрелки доезжают от 12 до текущего времени
    const now = new Date(), v = Object.fromEntries(this.zone.formatToParts(now).map(p => [p.type, +p.value]));
    const s = v.second + (calm.matches ? 0 : now.getMilliseconds() / 1000), m = v.minute + s / 60, h = v.hour % 12 + m / 60;
    for (const [id, a] of [['hh', h * 30], ['mm', m * 6], ['ss', s * 6]]) $('#' + id).setAttribute('transform', `rotate(${a * this.in} 100 100)`);
    const text = `${String(v.hour).padStart(2, '0')}:${String(v.minute).padStart(2, '0')}`;
    if (this.text !== text) $('#clockText').textContent = this.text = text;
  } };
$('#copyMail').addEventListener('click', async e => {
  const b = e.currentTarget; let ok = true;
  try { await navigator.clipboard.writeText('serezhaok@gmail.com'); } catch { ok = false; }
  b.textContent = ok ? 'Copied' : 'Select and copy'; setTimeout(() => { b.textContent = 'Copy'; }, 1600);
});

/* ───────── Панель настроек ───────── */
const FIELDS = [
  ['Process', [['see', 'Глубина видимости, шагов', .4, 5, .1], ['haze', 'Сила размытия, px', 0, 40, 1], ['gap', 'Расстояние между шагами', .5, 2.5, .05], ['pace', 'Скролл на один шаг, px', 150, 1000, 10]]],
  ['Линза', [['lens', 'Впуклость в покое', 0, 1, .02], ['boost', 'Впуклость от скорости скролла', 0, 2.5, .05], ['zoom', 'Отдаление центра от скорости', 0, .4, .01]]],
  ['Переходы', [['resp', 'Длительность, с', .25, 1.6, .01], ['bounce', 'Упругость', 0, .6, .01], ['stagger', 'Задержка между превью, мс', 0, 60, 1], ['bend', 'Изгиб в полёте', 0, 3, .1]]],
  ['Скролл', [['smooth', 'Отзывчивость', 3, 24, .5], ['resist', 'Сопротивление перед следующим', 120, 1200, 20]]],
  ['Превью', [['dock', 'Увеличение в столбике', 0, 2, .05], ['radius', 'Скругление углов, px', 0, 40, 1]]],
];
const form = $('#tune'), tuneBtn = $('#tuneBtn');
form.innerHTML = `<div class="row">${Object.keys(PRESETS).map(k => `<button type="button" data-preset="${k}">${k}</button>`).join('')}</div>`
  + FIELDS.map(([t, f]) => `<fieldset><legend>${t}</legend>${f.map(([k, l, a, b, s]) => `<label for="p-${k}">${l}<output for="p-${k}"></output><input id="p-${k}" type="range" min="${a}" max="${b}" step="${s}"></label>`).join('')}</fieldset>`).join('')
  + '<div class="row"><button type="button" id="slowBtn" aria-pressed="false">Замедлить ×5</button><button type="button" id="copyBtn">Скопировать значения</button></div>';
const show = () => {
  for (const k in DEF) { const i = $('#p-' + k); i.value = P[k]; i.parentNode.querySelector('output').textContent = P[k]; }
  form.querySelectorAll('[data-preset]').forEach(b => b.setAttribute('aria-pressed', Object.keys(DEF).every(k => PRESETS[b.dataset.preset][k] === P[k])));
  document.documentElement.style.setProperty('--rad', P.radius + 'px');
  try { localStorage.setItem(KEY, JSON.stringify(P)); } catch {}
};
form.addEventListener('submit', e => e.preventDefault());
form.addEventListener('input', e => { const u = PS.p / P.pace; P[e.target.id.slice(2)] = +e.target.value; if (PS.el === Proc.el) { PS.max = pageMax(PS.el); PS.p = PS.t = u * P.pace; } show(); });
form.addEventListener('click', e => { const p = e.target.dataset.preset; if (p) { Object.assign(P, PRESETS[p]); show(); } });
tuneBtn.addEventListener('click', () => { form.hidden = !form.hidden; tuneBtn.setAttribute('aria-expanded', !form.hidden); $('span', tuneBtn).textContent = form.hidden ? 'Настройки' : 'Свернуть'; });
$('#slowBtn').addEventListener('click', e => { slow = !slow; e.target.setAttribute('aria-pressed', slow); });
$('#copyBtn').addEventListener('click', async e => {
  let ok = true; try { await navigator.clipboard.writeText(JSON.stringify(P)); } catch { ok = false; }
  e.target.textContent = ok ? 'Скопировано' : 'Не удалось скопировать'; setTimeout(() => { e.target.textContent = 'Скопировать значения'; }, 1500);
});

/* ───────── Загрузка и старт ───────── */
// fetch → blob: картинка остаётся «своей» для WebGL даже внутри изолированного фрейма
const blob = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.blob(); };
async function load(t) {
  const b = await createImageBitmap(await blob(t.d.cover));
  t.m.ar = t.m.ar0 = b.width / b.height; GL.upload(t.m.tex, b); t.m.loaded = true; b.close();
  if (docCache.has(t.i)) sizeDoc(docCache.get(t.i));
  if (!t.d.video || calm.matches) return;
  const v = document.createElement('video'); v.muted = v.loop = v.playsInline = true;
  v.src = URL.createObjectURL(await blob(t.d.video)); t.vid = v;
}
show(); layout(); solveDock();
{
  const i = DATA.findIndex(d => d.slug === location.hash.slice(1));
  if (i >= 0) { mode = 'case'; cur = i; homeAmt = 0; mount(true); }
  else if (PAGES.includes(location.hash.slice(1))) { homeAmt = sceneA = 0; openPage(location.hash.slice(1), true); }
  sync(true);
  tiles.forEach((t, k) => { // первое появление: превью разлетаются из середины ряда
    const g = target(k); t.pose = { ...g };
    if (mode === 'home' && k < G.intro.length && !calm.matches) {
      Object.assign(t.off, { x: W / 2 - g.x, y: G.low + H * .2 - g.y, w: 1 - g.w, h: 1 - g.h }); t.delay = .15 + k * .06;
      for (const q of KEYS) t.pose[q] += t.off[q];
    }
  });
}
if (GL) tiles.forEach(t => load(t).catch(e => console.warn('cover', e)));
document.fonts?.ready.then(() => layout());
requestAnimationFrame(frame);
window.proto = { P, tiles, CS, HS, PS, menu, dock, step, get state() { return { mode, under, sceneA, cur, pull, nextA }; } }; // для проверки из консоли
}
