/* Лайк кейса. Тапать можно сколько угодно: каждый тап сразу +1 и своя анимация, предыдущая не прерывается.
   Пока число хранится в браузере. Общий счётчик подключается заменой load и save. */
window.Like = (() => {
  const el = document.querySelector('#likeBtn'), num = el.querySelector('span');
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), KEY = 'portfolio-likes';
  let slug = '', title = '', all = load();
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch {} }
  const short = n => n < 1000 ? String(n) : (Math.floor(n / 100) / 10) + 'k';
  function draw(from) {
    const n = all[slug] || 0, text = short(n);
    el.setAttribute('aria-label', `Like ${title}, ${n} ${n === 1 ? 'like' : 'likes'}`);
    if (num.textContent === text) return;
    num.textContent = text;
    if (!calm.matches) num.animate([{ transform: `translateY(${from}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1)' });
  }
  /* Анимация снята покадрово с видео заказчика (30 к/с, кадры 16–50). Единицы — пиксели видео, центр сердца в нуле.
     Сердце сжимается, из центра растёт круг и краснеет, из-под сердца вылетают восемь лучей */
  const F0 = 16, ms = f => (f - F0) * 1000 / 30, NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent.append(n); return n; };
  // дорожка: [кадр, значение]… → ключи для WAAPI, крайние значения держатся до начала и после конца
  const track = (keys, end, css) => [[F0, keys[0][1]], ...keys, [end, keys.at(-1)[1]]].map(([f, v]) => ({ offset: (f - F0) / (end - F0), ...css(v) }));
  const scale = v => ({ transform: `scale(${v})` });
  const SQUASH = track([[17, .99], [18, .975], [19, .955], [20, .935], [21, .928], [22, .93], [24, .945], [26, .965], [28, .985], [31, 1]], 32, scale);
  const GROW = track([[22, 0], [23, .015], [24, .085], [25, .175], [26, .315], [27, .555], [28, .96], [29, 1.47], [30, 1.88], [31, 2.2], [32, 2.8]], 39, scale);
  const TINT = track([[23, '#6f60fe'], [25, '#8d4afe'], [27, '#ab34fd'], [29, '#cb1dfe'], [31, '#e708ff'], [32, '#e90de1'], [33, '#ee15c9'], [34, '#f01aad'], [35, '#f62192'], [36, '#f82676'], [37, '#fb2f5e'], [38, '#fd3440']], 39, fill => ({ fill }));
  const FLY = [[24, 0], [26, .17], [28, .43], [29, .52], [30, .61], [31, .7], [32, .77], [33, .825], [34, .868], [35, .91], [36, .937], [38, .976], [41, 1]];
  // остриё x, y · длина · ширина · направление, ° · цвет · задержка, кадров
  const RAYS = [[254, -280, 247, 58, -50, '#fcb11a', 0], [-210, -294, 167, 21, -125, '#fe3425', 0], [-147, 187, 142, 33, 131, '#fe4d73', 0], [182, 263, 171, 22, 55, '#fe7a4d', 1],
    [-237, -216, 156, 32, -145, '#fd1876', 2], [318, -219, 172, 44, -28, '#febe12', 3], [-239, 142, 102, 26, 152, '#ff09ad', 4], [205, 150, 158, 33, 35, '#fe9c31', 4]];
  const rays = el.querySelector('.rays'), fills = el.querySelector('.fills'), base = el.querySelector('.heart');
  let live = 0, take = 0;
  function reset() { take++; live = 0; rays.replaceChildren(); fills.replaceChildren(); for (const a of base.getAnimations()) a.cancel(); }
  function burst(done) {
    if (calm.matches) return done();
    const my = take;
    base.getAnimations().forEach(a => a.cancel()); base.animate(SQUASH, ms(32));
    if (live > 7) return done(); // очень частые тапы: слоёв хватает и так
    live++;
    const c = make('circle', { r: 100 }, fills);
    c.animate(TINT, { duration: ms(39), fill: 'both' });
    c.animate(GROW, { duration: ms(39), fill: 'both' }).onfinish = () => { if (my === take) { done(); c.remove(); } };
    const g = make('g', {}, rays);
    for (const [x, y, len, w, dir, fill, late] of RAYS) {
      const r = make('path', { d: `M0 0L${len} ${w / 2}V${-w / 2}Z`, transform: `translate(${x} ${y}) rotate(${dir})`, fill }, make('g', {}, g)).parentNode;
      r.animate(track(FLY.map(([f, v]) => [f + late, v]), 51, scale), { duration: ms(51), fill: 'both' });
      r.animate(track([[41 + late, 1], [46 + late, 0]], 51, opacity => ({ opacity })), { duration: ms(51), fill: 'both' });
    }
    setTimeout(() => { if (my === take) { g.remove(); live--; } }, ms(51) + 60);
  }
  el.addEventListener('keydown', e => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); });
  el.addEventListener('click', () => { if (!slug) return; all[slug] = (all[slug] || 0) + 1; save(); draw(12); burst(paint); });
  const paint = () => el.classList.toggle('liked', (all[slug] || 0) > 0);
  return {
    show(d) { // null — мы не в кейсе
      el.classList.toggle('on', !!d); el.inert = !d;
      if (d && d.slug !== slug) { slug = d.slug; title = d.title; reset(); draw(8); paint(); }
    } };
})();
