/* Process: полёт камеры вглубь схемы. Уровни стоят друг за другом по Z и поднимаются вверх, скролл двигает камеру.
   Туман считается от точки резкости: дальше — прозрачнее и размытее, ближе — тоже, потому что шаг уже пройден.
   Узлы — DOM, чтобы текст был чётким и доступным, линии и пыль — canvas под ними. */
window.Proc = (() => {
  const D = window.PROCESS, el = document.querySelector('#page-process'), cv = el.querySelector('canvas'), g = cv.getContext('2d');
  const card = el.querySelector('#procTip'), world = el.querySelector('.world');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = t => t * t * (3 - 2 * t);
  const INK = '17,17,17', AGENT = '0,119,230', F = 900; // F — расстояние до точки резкости
  const nodes = [], by = {};
  const add = (tag, cls, html, o) => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; world.append(e); const n = { el: e, x: 0, rx: 0, ry: 0, ...o }; nodes.push(n); if (n.id) by[n.id] = n; return n; };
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
  by.join = { k: D.join.level + 1, x: 0, rx: 0, ry: 0 };

  const edges = [];
  const link = (a, to) => { for (const t of to || []) { const dash = t[0] === '-', b = by[dash ? t.slice(1) : t]; edges.push({ a, b, dash, arrow: !dash && b !== by.join }); } };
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
    W = w; H = h; U = clamp(Math.min(W / 440, H / 440), .7, 2); rise = H * .5; cy = H * .6;
    const r = Math.min(devicePixelRatio || 1, 2); cv.width = W * r; cv.height = H * r; g.setTransform(r, 0, 0, r, 0, 0);
    el.style.setProperty('--u', U);
  }
  /* линия из мировых точек: каждый отрезок получает свой туман, размытие заменяет широкий бледный штрих */
  function stroke(pts, { dash, color = INK, base = 1, grow = 1 }) {
    const m = pts.length - 1, till = grow * m;
    let a = project(pts[0]); g.lineCap = dash ? 'round' : 'butt';
    for (let i = 0; i < m && i < till; i++) {
      const full = project(pts[i + 1]);
      let b = full;
      if (a && b && till < i + 1) { const t = till - i; b = { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), s: mix(a.s, b.s, t), d: mix(a.d, b.d, t) }; }
      if (a && b && !(dash && i % 2)) {
        const d = (a.d + b.d) / 2, w = 1.6 * U * Math.min(2.2, (a.s + b.s) / 2), bl = soft(d) * .7, al = fog(d) * base * Math.min(1, 1.6 * w / (w + bl));
        if (al > .01) { g.strokeStyle = `rgba(${color},${al})`; g.lineWidth = w + bl; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
      }
      a = full;
    }
    return a;
  }
  function head(from, to, color, base) {
    const a = project(from), b = project(to); if (!a || !b) return;
    const al = fog(b.d) * base; if (al < .02) return;
    const t = Math.atan2(b.y - a.y, b.x - a.x), l = 8 * U * Math.min(2, b.s), w = 1.6 * U * Math.min(2.2, b.s), bl = soft(b.d) * .3;
    g.lineCap = 'round'; g.strokeStyle = `rgba(${color},${al * Math.min(1, 1.6 * w / (w + bl))})`; g.lineWidth = w + bl; g.beginPath();
    g.moveTo(b.x - Math.cos(t - .62) * l, b.y - Math.sin(t - .62) * l); g.lineTo(b.x, b.y); g.lineTo(b.x - Math.cos(t + .62) * l, b.y - Math.sin(t + .62) * l); g.stroke();
  }
  // выход сверху овала и вход снизу, со сдвигом в сторону соседа
  const port = (nd, other, up) => { const dx = clamp((other.x - nd.x) * .35, -nd.rx * .6, nd.rx * .6), y = nd.rx ? nd.ry * Math.sqrt(1 - (dx / nd.rx) ** 2) : 0; return pt(nd.k, nd.x + dx, up ? -y - (nd.rx ? 2 : 0) : y + (nd.rx ? 5 : 0)); };
  const between = (a, b, m) => Array.from({ length: m + 1 }, (_, i) => { const t = i / m; return { k: mix(a.k, b.k, t), x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) }; });

  function draw(still) {
    g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round';
    if (!still) for (const q of dust) {
      const span = P.see + 1.4, k = at - .7 + (((q.k * span - at) % span) + span) % span, p = project({ k, x: cam.x + Math.cos(q.a) * q.r * W * .7, y: roadY(k) + Math.sin(q.a) * q.r * H * .7 });
      if (!p) continue; const al = fog(p.d) * .5, r = q.s * p.s + soft(p.d) * .25; if (al < .02) continue;
      g.fillStyle = `rgba(120,116,140,${al * q.s / (q.s + soft(p.d) * .3)})`; g.beginPath(); g.arc(p.x, p.y, r, 0, 6.3); g.fill();
    }
    for (const b of D.back) {
      const a = by[b.from], side = Math.sign(b.x), far = Math.min(...b.to.map(t => by[t].k));
      if (at - .8 > a.k) continue;
      const lo = Math.max(far, at - .85), hi = Math.min(a.k, at + P.see + .3), N = Math.ceil((hi - lo) * 40);
      if (N > 0) stroke(Array.from({ length: N + 1 }, (_, i) => pt(mix(lo, hi, i / N), b.x)), { base: .5 });
      stroke([pt(a.k, a.x + side * a.rx), pt(a.k, b.x)], { base: .5 });
      for (const t of b.to) { const q = by[t], z = pt(q.k, q.x + side * (q.rx + 5)), s = pt(q.k, b.x); stroke([s, z], { base: .5 }); head(s, z, INK, .5); }
    }
    for (const e of edges) {
      if (e.b.k < at - .8 || e.a.k > at + P.see + .4) continue;
      if (at < e.a.k - .78) continue;
      const a = port(e.a, e.b, true), b = port(e.b, e.a, false), grow = smooth(clamp((at - e.a.k + .8) / .75)), pts = between(a, b, e.dash ? 17 : 48);
      stroke(pts, { dash: e.dash, grow }); if (e.arrow && grow > .98) head(pts.at(-2), b, INK, 1);
    }
    const j = project(pt(by.join.k, 0)); if (j && fog(j.d) > .02) { g.fillStyle = `rgba(${INK},${fog(j.d)})`; g.beginPath(); g.arc(j.x, j.y, 3.6 * U * j.s + soft(j.d) * .3, 0, 6.3); g.fill(); }
  }
  function place() {
    for (const nd of nodes) {
      const p = project(pt(nd.k, nd.x)), a = p ? fog(p.d) : 0, on = a > .012;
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
    if (W < 810 || nd.pair) { x = W < 810 ? (W - card.w) / 2 : clamp(p.x - card.w / 2, 20, W - card.w - 20); y = p.y + ry + 14; if (y + card.h > H - 76) y = p.y - ry - 14 - card.h; }
    else { x = p.x + rx + 16; if (x + card.w > W - 20) x = p.x - rx - 16 - card.w; y = clamp(p.y - card.h / 2, 80, H - card.h - 20); }
    card.style.transform = `translate(${x}px,${y}px)`;
  }
  const api = {
    el, LAST, travel() {}, layout,
    length: params => LAST * params.pace,
    open() { intro = 1; over = focus = tapped = null; },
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
