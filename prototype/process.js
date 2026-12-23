/* Process: полёт камеры вглубь схемы. Уровни стоят друг за другом по Z и поднимаются вверх, скролл двигает камеру.
   Туман считается от точки резкости: дальше — прозрачнее и размытее, ближе — тоже, потому что шаг уже пройден.
   Узлы — DOM, чтобы текст был чётким и доступным, линии и пыль — canvas под ними. */
window.Proc = (() => {
  const D = window.PROCESS, el = document.querySelector('#page-process'), cv = el.querySelector('canvas'), g = cv.getContext('2d');
  const card = el.querySelector('#procTip'), world = el.querySelector('.world');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = t => t * t * (3 - 2 * t);
  const INK = '17,17,17', F = 900; // F — расстояние до точки резкости
  const nodes = [], by = {};
  const add = (tag, cls, html, o) => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; world.append(e); const n = { el: e, x: 0, y: 0, rx: 0, ry: 0, ...o }; n.z = n.k + (o.dz || 0); nodes.push(n); if (n.id) by[n.id] = n; return n; };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const hover = matchMedia('(hover:hover)').matches;
  add('div', 'ptitle', `<h1>${esc(D.title)}</h1><p class="lead"><span>${esc(D.lead)} ${hover ? 'Scroll to go deeper, hover a step for details.' : 'Scroll to go deeper, tap a step for details.'}</span></p>`, { k: 0 });
  D.levels.forEach((row, k) => row.forEach(d => {
    const nd = add('button', 'pn ' + (d.who || 'me') + (d.id === 'start' ? ' first' : ''), `<b>${esc(d.t)}</b>${d.s ? `<span>${esc(d.s)}</span>` : ''}`, { ...d, k: k + 1, x: d.x || 0, pair: row.length > 1 });
    nd.el.type = 'button'; nd.el.style.cssText = `--rx:${d.rx};--ry:${d.ry};--fs:${d.size || (d.rx > 100 ? 17 : 15.5)}`;
    nd.el.setAttribute('aria-description', d.detail);
    nd.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') over = nd; });
    nd.el.addEventListener('pointerleave', () => { if (over === nd) over = null; });
    nd.el.addEventListener('focus', () => { if (nd.el.matches(':focus-visible')) { focus = nd; api.travel(nd.k, 700); } });
    nd.el.addEventListener('blur', () => { if (focus === nd) focus = null; });
    nd.el.addEventListener('click', () => { if (Math.abs(nd.k - at) > .45) { tapped = null; api.travel(nd.k, 900); } else tapped = tapped === nd ? null : nd; });
  }));
  const LAST = D.levels.length + 1;
  const end = add('div', 'pend', `<p>${esc(D.outro)}</p><button type="button" class="btn dark">Next round</button>`, { k: LAST });
  end.el.querySelector('button').addEventListener('click', () => api.travel(by.map.k, 3200));
  end.el.querySelector('button').addEventListener('focus', e => { if (e.target.matches(':focus-visible')) api.travel(LAST, 700); });
  by.join = { k: D.join.level + 1, z: D.join.level + 1, y: 0, x: 0, rx: 0, ry: 0 };

  const edges = [], drawn = new Set();
  const link = (a, to) => { for (const t of to || []) { const dash = t[0] === '-', b = by[dash ? t.slice(1) : t]; edges.push({ a, b, dash }); } };
  for (const nd of nodes) link(nd, nd.to);
  link(by.join, D.joinTo);
  const dust = Array.from({ length: 150 }, () => ({ a: Math.random() * 6.283, r: .35 + Math.random() * 1.1, k: Math.random(), s: .6 + Math.random() * 1.6 }));

  let W = 0, H = 0, U = 1, S = 900, rise = 300, at = 0, over = null, focus = null, tapped = null, shown = null, intro = 1, P = {}, cam = { x: 0, y: 0, z: 0 }, cy = 0;
  // высота и боковой уход дороги на любой глубине
  const roadY = k => -(k * rise + Math.min(k, 1) * rise * .5), roadX = k => Math.sin(k * 1.15) * Math.min(W * .055, 70);
  const pt = (k, x, y = 0) => ({ k, x: roadX(k) + x * U, y: roadY(k) + y * U });
  const project = p => { const d = (p.k - at) * S + F; if (d < 90) return null; const s = F / d; return { x: W / 2 + (p.x - cam.x) * s, y: cy + (p.y - cam.y) * s, s, d: p.k - at }; };
  const fog = d => d >= 0 ? 1 - smooth(clamp((d - .12) / Math.max(.3, P.see))) : 1 - smooth(clamp((-d - .22) / .42));
  const soft = d => d >= 0 ? P.haze * clamp((d - .1) / Math.max(.3, P.see)) ** .8 : P.haze * clamp((-d - .15) / .6);

  function layout(w, h) {
    W = w; H = h; U = clamp(Math.min(W / 440, H / 440), .7, 2); rise = H * .5; cy = H * (W < 810 ? .52 : .6);
    const r = Math.min(devicePixelRatio || 1, 2); cv.width = W * r; cv.height = H * r; g.setTransform(r, 0, 0, r, 0, 0);
    el.style.setProperty('--u', U);
  }
  /* Одна линия — один путь постоянной толщины; туман вдоль неё даёт градиент прозрачности */
  function line(world, { dash, base = .55, grow = 1, arrow, merge }) {
    const m = world.length - 1, end = grow * m, pts = [];
    for (let i = 0; i <= m && i < end + 1; i++) {
      let q = world[i];
      if (i > end) { const o = world[i - 1], t = end - i + 1; q = { k: mix(o.k, q.k, t), x: mix(o.x, q.x, t), y: mix(o.y, q.y, t) }; }
      const s = project(q), al = s ? fog(s.d) : 0;
      if (al > .004) { s.al = al; pts.push(s); } else if (pts.length) break;
    }
    if (pts.length < 2) return;
    const a = pts[0], b = pts.at(-1), dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy || 1, w = clamp(1.5 * U, 1.25, 2.25);
    const gr = g.createLinearGradient(a.x, a.y, b.x, b.y); let at0 = 0;
    for (const q of pts) { at0 = clamp(((q.x - a.x) * dx + (q.y - a.y) * dy) / len, at0, 1); gr.addColorStop(at0, `rgba(${INK},${q.al * base})`); }
    g.strokeStyle = gr; g.lineWidth = w; g.setLineDash(dash ? [w * 3, w * 3] : []); g.beginPath(); g.moveTo(a.x, a.y);
    for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
    g.lineTo(b.x, b.y); g.stroke();
    if (!arrow || grow < .06) return;
    // на кончике летит ромбик с вогнутыми сторонами, остриём по ходу линии
    const o = pts.at(-3) || a, l = 5.5 * U * clamp(b.s, .55, 1.25), c = l * .16;
    // сходящиеся линии перед самой точкой встречи выравниваются, чтобы ромбики сложились в один
    const dir = Math.atan2(b.y - o.y, b.x - o.x), turn = mix(dir, -Math.PI / 2, merge ? smooth(clamp((grow - .85) / .15)) : 0);
    g.setLineDash([]); g.fillStyle = `rgba(${INK},${b.al * Math.min(1, base * 1.7)})`;
    g.save(); g.translate(b.x, b.y); g.rotate(turn); g.beginPath(); g.moveTo(l, 0);
    g.quadraticCurveTo(c, c, 0, l); g.quadraticCurveTo(-c, c, -l, 0); g.quadraticCurveTo(-c, -c, 0, -l); g.quadraticCurveTo(c, -c, l, 0); g.fill(); g.restore();
  }
  // от середины верхней грани к середине нижней: из блока выходит и в блок входит вертикально
  const GAP = 10;
  const curve = (a, b) => Array.from({ length: 33 }, (_, i) => { const t = i / 32, p = pt(a.z, a.x, a.rx ? a.y - a.ry - GAP : 0), q = pt(b.z, b.x, b.rx ? b.y + b.ry + GAP : 0); return { k: mix(p.k, q.k, t), x: mix(p.x, q.x, smooth(t)), y: mix(p.y, q.y, t) }; });
  // четверть дуги от боковой грани блока к направляющей вдоль стенки
  const bend = (nd, x, dir, gap) => Array.from({ length: 13 }, (_, i) => { const t = i / 12 * Math.PI / 2, x0 = nd.x + Math.sign(x) * (nd.rx + gap); return pt(mix(nd.z, nd.k + dir * .3, 1 - Math.cos(t)), mix(x0, x, Math.sin(t)), nd.y * Math.cos(t)); });

  function draw(still) {
    g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
    if (!still) for (const q of dust) {
      const span = P.see + 1.4, k = at - .7 + (((q.k * span - at) % span) + span) % span, p = project({ k, x: cam.x + Math.cos(q.a) * q.r * W * .7, y: roadY(k) + Math.sin(q.a) * q.r * H * .7 });
      if (!p) continue; const al = fog(p.d) * .5, r = q.s * p.s + soft(p.d) * .25; if (al < .02) continue;
      g.fillStyle = `rgba(120,116,140,${al * q.s / (q.s + soft(p.d) * .3)})`; g.beginPath(); g.arc(p.x, p.y, r, 0, 6.3); g.fill();
    }
    // возврат прочерчивается от последнего шага к зрителю и дальше остаётся, чтобы его было видно на обратном пути
    for (const { from, to, x } of D.back) {
      const a = by[from], rx = W < 810 ? x : x * 1.2, ends = to.map(t => by[t]), far = Math.min(...ends.map(q => q.k)) + .3;
      if (at > a.k + .55) drawn.add(from); else if (at < far - .8) drawn.delete(from);
      const done = drawn.has(from), grow = done ? 1 : smooth(clamp((at - a.k - .03) / .5));
      if (!grow) continue;
      const lo = Math.max(far, at - .7), hi = Math.min(a.k - .3, at + P.see + .2), N = Math.ceil((hi - lo) * 24);
      line([...(hi === a.k - .3 ? bend(a, rx, -1, GAP) : []), ...(N > 0 ? Array.from({ length: N + 1 }, (_, i) => pt(mix(hi, lo, i / N), rx)) : [])], { base: .28, grow });
      if (done) for (const q of ends) line(bend(q, rx, 1, GAP).reverse(), { base: .28, arrow: true });
    }
    // линия растёт вместе со скроллом: у шага её ещё нет, к следующему шагу она как раз дотягивается
    for (const e of edges) {
      const grow = clamp(((at - e.a.k) / (e.b.k - e.a.k) - .04) / .84);
      if (grow && e.b.k > at - .8) line(curve(e.a, e.b), { dash: e.dash, grow, merge: !e.dash, arrow: e.b !== by.join || at < e.b.k + .04 }); // в точке схода ромбики сливаются и летят дальше
    }
  }
  function place() {
    for (const nd of nodes) {
      const p = project(pt(nd.z, nd.x, nd.y)), a = p ? fog(p.d) : 0, on = a > .012;
      if (on !== nd.on) { nd.on = on; nd.el.classList.toggle('off', !on); }
      if (!on) continue;
      const b = Math.round(soft(p.d) / p.s * 2) / 2;
      nd.p = p; nd.el.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%) scale(${p.s})`; nd.el.style.opacity = a;
      if (b !== nd.b) { nd.b = b; nd.el.style.filter = b ? `blur(${b}px)` : ''; }
      nd.el.classList.toggle('near', Math.abs(p.d) < .45);
    }
  }
  function tip() {
    const near = nd => nd && nd.on && Math.abs(nd.k - at) < .38 ? nd : null, nd = near(over) || near(focus) || near(tapped);
    if (tapped && Math.abs(tapped.k - at) > .6) tapped = null;
    if (nd !== shown) {
      shown?.el.classList.remove('act'); shown = nd; card.classList.toggle('on', !!nd);
      if (nd) { nd.el.classList.add('act'); card.querySelector('b').textContent = nd.t; card.querySelector('span').textContent = nd.detail; card.w = card.offsetWidth; card.h = card.offsetHeight; }
    }
    if (!nd) return;
    const p = nd.p, rx = nd.rx * U * p.s, ry = nd.ry * U * p.s; let x, y;
    if (W < 810 || nd.pair) { x = W < 810 ? (W - card.w) / 2 : clamp(p.x - card.w / 2, 20, W - card.w - 20); y = p.y + ry + 14; if (y + card.h > H - 84) y = p.y - ry - 14 - card.h; }
    else { x = p.x + rx + 16; if (x + card.w > W - 20) x = p.x - rx - 16 - card.w; y = clamp(p.y - card.h / 2, 80, H - card.h - 20); }
    card.style.transform = `translate(${x}px,${y}px)`;
  }
  const api = {
    el, LAST, travel() {}, layout,
    length: params => LAST * params.pace,
    open() { intro = 1; over = focus = tapped = null; drawn.clear(); },
    frame(p, dt, mouse, params, still) {
      P = params; S = 1000 * P.gap;
      intro = still ? 0 : intro * Math.exp(-3.2 * dt); if (intro < .001) intro = 0;
      const u = clamp(p / P.pace, 0, LAST), i = Math.min(LAST - 1, Math.floor(u)), f = u - i;
      at = i + mix(f, smooth(f), .75) - intro * .7; // у каждого шага камера притормаживает
      cam.x = roadX(at) + mouse.x * 70; cam.y = roadY(Math.max(at, 0)) + mouse.y * 44 + (at < 0 ? -at * rise * .3 : 0);
      draw(still); place(); tip();
    },
    get state() { return { at, U, shown: shown?.id || null, visible: nodes.filter(q => q.on).map(q => q.id || q.el.className) }; },
  };
  return api;
})();
