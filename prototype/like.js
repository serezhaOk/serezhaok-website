/* Лайк кейса. Тапать можно сколько угодно: каждый тап сразу +1 и своя анимация, предыдущая не прерывается.
   Общее число хранит likes-worker на Cloudflare. Тапы уходят туда пачкой после паузы. Если сервис недоступен
   или LIKES_API пуст, видны только свои лайки из браузера. */
window.Like = (() => {
  const API = window.LIKES_API || '', BATCH = 100;
  const el = document.querySelector('#likeBtn'), num = el.querySelector('span');
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const load = key => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
  const save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };
  const MINE = 'portfolio-likes', QUEUE = 'portfolio-likes-queue';
  let slug = '', title = '', mine = load(MINE), queue = load(QUEUE), totals = null, asked = -1e9, timer = 0, busy = false;
  const count = () => totals ? (totals[slug] || 0) + (queue[slug] || 0) : mine[slug] || 0;
  async function refresh() {
    if (!API || busy || performance.now() - asked < 3e4) return;
    asked = performance.now();
    try { const r = await fetch(API + '/likes'); if (r.ok) { totals = await r.json(); if (slug) draw(8); } } catch {}
  }
  const spend = (s, n) => { queue[s] = (queue[s] || 0) - n; if (queue[s] <= 0) delete queue[s]; save(QUEUE, queue); };
  const send = (s, n, keepalive) => fetch(`${API}/likes/${s}?n=${n}`, { method: 'POST', keepalive });
  function later(ms) { clearTimeout(timer); timer = setTimeout(flush, ms); }
  async function flush() {
    const s = Object.keys(queue)[0]; if (!API || busy || !s) return;
    busy = true; const n = Math.min(BATCH, queue[s]); let ok = false;
    try {
      const r = await send(s, n);
      if (r.ok) { const total = (await r.json()).n; if (totals) totals[s] = total; spend(s, n); ok = true; }
      else if (r.status !== 429 && r.status < 500) { spend(s, n); ok = true; } // такой запрос не примут и потом
    } catch {}
    busy = false; if (slug) draw(8);
    if (Object.keys(queue).length) later(ok ? 50 : 2e4);
  }
  addEventListener('pagehide', () => { if (API && !busy && navigator.onLine) for (const s of Object.keys(queue)) { const n = Math.min(BATCH, queue[s]); spend(s, n); send(s, n, true).catch(() => {}); } });
  const short = n => n < 1000 ? String(n) : (Math.floor(n / 100) / 10) + 'k';
  function draw(from) {
    const n = count(), text = short(n);
    el.setAttribute('aria-label', `Like ${title}, ${n} ${n === 1 ? 'like' : 'likes'}`);
    if (num.textContent === text) return;
    num.textContent = text;
    if (!calm.matches) num.animate([{ transform: `translateY(${from}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1)' });
  }
  /* Основа снята покадрово с видео заказчика: из центра растёт круг и краснеет, из-под сердца вылетают пять искр.
     Ключи — номера кадров видео, единицы — его пиксели, центр сердца в нуле. По просьбе заказчика быстрее оригинала,
     пружинит сильнее, искры крупнее и каждый раз летят в новые стороны */
  const F0 = 18, SPEED = 1.6, SIZE = [1.6, 2.3], ms = f => (f - F0) * 1000 / 30 / SPEED, NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent.append(n); return n; };
  // дорожка: [кадр, значение]… → ключи для WAAPI, крайние значения держатся до начала и после конца
  const track = (keys, end, css) => [[F0, keys[0][1]], ...keys, [end, keys.at(-1)[1]]].map(([f, v]) => ({ offset: (f - F0) / (end - F0), ...css(v) }));
  const scale = v => ({ transform: `scale(${v})` });
  const POP = [[21, .81], [28, 1.24], [33, .92], [38, 1.06], [43, .98], [48, 1]];
  const GROW = track([[22, 0], [23, .015], [24, .085], [25, .175], [26, .315], [27, .555], [28, .96], [29, 1.47], [30, 1.88], [31, 2.2], [32, 2.8]], 39, scale);
  const TINT = track([[23, '#6f60fe'], [25, '#8d4afe'], [27, '#ab34fd'], [29, '#cb1dfe'], [31, '#e708ff'], [32, '#e90de1'], [33, '#ee15c9'], [34, '#f01aad'], [35, '#f62192'], [36, '#f82676'], [37, '#fb2f5e'], [38, '#fd3440']], 39, fill => ({ fill }));
  const FLY = [[24, 0], [26, .17], [28, .43], [29, .52], [30, .61], [31, .7], [32, .77], [33, .825], [34, .868], [35, .91], [36, .937], [38, .976], [41, 1]];
  // от центра до острия · длина · ширина · цвет · задержка, кадров
  const RAYS = [[378, 247, 58, '#fcb11a', 0], [321, 156, 32, '#fd1876', 2], [386, 172, 44, '#febe12', 3], [278, 102, 26, '#ff09ad', 4], [320, 171, 22, '#fe7a4d', 1]];
  const rays = el.querySelector('.rays'), fills = el.querySelector('.fills'), pop = el.querySelector('.pop');
  let live = 0, take = 0;
  function reset() { take++; live = 0; rays.replaceChildren(); fills.replaceChildren(); for (const a of pop.getAnimations()) a.cancel(); }
  function burst(done) {
    if (calm.matches) return done();
    const my = take;
    const now = new DOMMatrix(getComputedStyle(pop).transform).a; // следующий тап подхватывает пружину с текущего размера
    pop.getAnimations().forEach(a => a.cancel());
    pop.animate([[F0, now], ...POP].map(([f, v]) => ({ offset: (f - F0) / 30, transform: `scale(${v})`, easing: 'cubic-bezier(.35,0,.4,1)' })), ms(48));
    el.animate([{ transform: 'scale(.94)' }, { transform: 'scale(1.06)', offset: .4 }, { transform: 'scale(.98)', offset: .7 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    if (live > 9) return done(); // очень частые тапы: слоёв хватает и так
    live++;
    const c = make('circle', { r: 100 }, fills);
    c.animate(TINT, { duration: ms(39), fill: 'both' });
    c.animate(GROW, { duration: ms(39), fill: 'both' }).onfinish = () => { if (my === take) { done(); c.remove(); } };
    const g = make('g', {}, rays);
    const turn = Math.random() * 360, order = RAYS.map((_, k) => k).sort(() => Math.random() - .5);
    RAYS.forEach(([dist, len0, w0, fill, late], k) => { // по кругу вразброс: случайный поворот, порядок и сдвиг
      const dir = turn + order[k] * 360 / RAYS.length + (Math.random() * 2 - 1) * 22, len = len0 * SIZE[0], w = w0 * SIZE[1];
      const r = make('path', { d: `M0 0L${len} ${w / 2}V${-w / 2}Z`, transform: `rotate(${dir}) translate(${dist})`, fill }, make('g', {}, g)).parentNode;
      r.animate(track(FLY.map(([f, v]) => [f + late, v]), 51, scale), { duration: ms(51), fill: 'both' });
      r.animate(track([[41 + late, 1], [46 + late, 0]], 51, opacity => ({ opacity })), { duration: ms(51), fill: 'both' });
    });
    setTimeout(() => { if (my === take) { g.remove(); live--; } }, ms(51) + 60);
  }
  el.addEventListener('keydown', e => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); });
  el.addEventListener('click', () => { if (!slug) return; mine[slug] = (mine[slug] || 0) + 1; save(MINE, mine); if (API) { queue[slug] = (queue[slug] || 0) + 1; save(QUEUE, queue); later(700); } draw(12); burst(paint); });
  const paint = () => el.classList.toggle('liked', (mine[slug] || 0) > 0);
  return {
    show(d) { // null — мы не в кейсе
      el.classList.toggle('on', !!d); el.inert = !d;
      if (d && d.slug !== slug) { slug = d.slug; title = d.title; reset(); draw(8); paint(); }
      if (d) { refresh(); if (Object.keys(queue).length && !timer) later(700); }
    } };
})();
