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
  /* Основа снята покадрово с видео заказчика: из центра растёт круг и краснеет, из-под сердца вылетают восемь искр.
     Ключи — номера кадров видео, единицы — его пиксели, центр сердца в нуле. По просьбе заказчика быстрее оригинала,
     пружинит сильнее, искры крупнее и каждый раз летят в новые стороны */
  const F0 = 18, SPEED = 1.6, SIZE = [1.6, 2.3], ms = f => (f - F0) * 1000 / 30 / SPEED, NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent.append(n); return n; };
  // дорожка: [кадр, значение]… → ключи для WAAPI, крайние значения держатся до начала и после конца
  const track = (keys, end, css) => [[F0, keys[0][1]], ...keys, [end, keys.at(-1)[1]]].map(([f, v]) => ({ offset: (f - F0) / (end - F0), ...css(v) }));
  const scale = v => ({ transform: `scale(${v})` });
  const POP = [[21, .74], [28, 1.36], [33, .88], [38, 1.1], [43, .97], [48, 1]];
  const GROW = track([[22, 0], [23, .015], [24, .085], [25, .175], [26, .315], [27, .555], [28, .96], [29, 1.47], [30, 1.88], [31, 2.2], [32, 2.8]], 39, scale);
  const TINT = track([[23, '#6f60fe'], [25, '#8d4afe'], [27, '#ab34fd'], [29, '#cb1dfe'], [31, '#e708ff'], [32, '#e90de1'], [33, '#ee15c9'], [34, '#f01aad'], [35, '#f62192'], [36, '#f82676'], [37, '#fb2f5e'], [38, '#fd3440']], 39, fill => ({ fill }));
  const FLY = [[24, 0], [26, .17], [28, .43], [29, .52], [30, .61], [31, .7], [32, .77], [33, .825], [34, .868], [35, .91], [36, .937], [38, .976], [41, 1]];
  // от центра до острия · длина · ширина · цвет · задержка, кадров
  const RAYS = [[378, 247, 58, '#fcb11a', 0], [321, 156, 32, '#fd1876', 2], [238, 142, 33, '#fe4d73', 0], [386, 172, 44, '#febe12', 3],
    [361, 167, 21, '#fe3425', 0], [278, 102, 26, '#ff09ad', 4], [320, 171, 22, '#fe7a4d', 1], [254, 158, 33, '#fe9c31', 4]];
  const rays = el.querySelector('.rays'), fills = el.querySelector('.fills'), pop = el.querySelector('.pop');
  let live = 0, take = 0;
  function reset() { take++; live = 0; rays.replaceChildren(); fills.replaceChildren(); for (const a of pop.getAnimations()) a.cancel(); }
  function burst(done) {
    if (calm.matches) return done();
    const my = take;
    const now = new DOMMatrix(getComputedStyle(pop).transform).a; // следующий тап подхватывает пружину с текущего размера
    pop.getAnimations().forEach(a => a.cancel());
    pop.animate([[F0, now], ...POP].map(([f, v]) => ({ offset: (f - F0) / 30, transform: `scale(${v})`, easing: 'cubic-bezier(.35,0,.4,1)' })), ms(48));
    el.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1.09)', offset: .4 }, { transform: 'scale(.98)', offset: .7 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    if (live > 9) return done(); // очень частые тапы: слоёв хватает и так
    live++;
    const c = make('circle', { r: 100 }, fills);
    c.animate(TINT, { duration: ms(39), fill: 'both' });
    c.animate(GROW, { duration: ms(39), fill: 'both' }).onfinish = () => { if (my === take) { done(); c.remove(); } };
    const g = make('g', {}, rays);
    const turn = Math.random() * 360, order = RAYS.map((_, k) => k).sort(() => Math.random() - .5);
    RAYS.forEach(([dist, len0, w0, fill, late], k) => { // по кругу вразброс: случайный поворот, порядок и сдвиг
      const dir = turn + order[k] * 45 + (Math.random() * 2 - 1) * 15, len = len0 * SIZE[0], w = w0 * SIZE[1];
      const r = make('path', { d: `M0 0L${len} ${w / 2}V${-w / 2}Z`, transform: `rotate(${dir}) translate(${dist})`, fill }, make('g', {}, g)).parentNode;
      r.animate(track(FLY.map(([f, v]) => [f + late, v]), 51, scale), { duration: ms(51), fill: 'both' });
      r.animate(track([[41 + late, 1], [46 + late, 0]], 51, opacity => ({ opacity })), { duration: ms(51), fill: 'both' });
    });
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
