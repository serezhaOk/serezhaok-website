/* Лайк кейса. Тапать можно сколько угодно: каждый тап сразу +1 и своя анимация, предыдущая не прерывается.
   Пока число хранится в браузере. Общий счётчик подключается заменой load и save,
   анимация из Lottie — заменой burst. */
window.Like = (() => {
  const el = document.querySelector('#likeBtn'), heart = el.querySelector('svg'), num = el.querySelector('span');
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), KEY = 'portfolio-likes';
  let slug = '', title = '', all = load();
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch {} }
  const short = n => n < 1000 ? String(n) : (Math.floor(n / 100) / 10) + 'k';
  function draw(from) {
    const n = all[slug] || 0, text = short(n);
    el.classList.toggle('liked', n > 0);
    el.setAttribute('aria-label', `Like ${title}, ${n} ${n === 1 ? 'like' : 'likes'}`);
    if (num.textContent === text) return;
    num.textContent = text;
    if (!calm.matches) num.animate([{ transform: `translateY(${from}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1)' });
  }
  function burst() {
    if (calm.matches) return;
    heart.animate([{ transform: 'scale(.7)' }, { transform: 'scale(1.28)', offset: .35 }, { transform: 'scale(.94)', offset: .65 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    el.animate([{ transform: 'scale(.92)' }, { transform: 'scale(1.05)', offset: .4 }, { transform: 'none' }], { duration: 360, easing: 'ease-out' });
    if (el.querySelectorAll('.fly').length > 16) return;
    const f = heart.cloneNode(true), r = () => Math.random() * 2 - 1, x = r() * 20, tilt = r() * 24, up = 90 + Math.random() * 50, s = .7 + Math.random() * .5;
    f.classList.add('fly'); el.append(f);
    f.animate([
      { transform: 'translate(0,0) scale(.3)', opacity: 0 },
      { transform: `translate(${x * .5}px,${-up * .4}px) rotate(${tilt}deg) scale(${s})`, opacity: 1, offset: .25 },
      { transform: `translate(${-x * .4}px,${-up * .75}px) rotate(${-tilt * .6}deg) scale(${s})`, opacity: .9, offset: .65 },
      { transform: `translate(${x}px,${-up}px) rotate(${tilt * .5}deg) scale(${s * .8})`, opacity: 0 },
    ], { duration: 900 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => f.remove();
  }
  el.addEventListener('keydown', e => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); });
  el.addEventListener('click', () => { if (!slug) return; all[slug] = (all[slug] || 0) + 1; save(); draw(12); burst(); });
  return {
    show(d) { // null — мы не в кейсе
      el.classList.toggle('on', !!d); el.inert = !d;
      if (d && d.slug !== slug) { slug = d.slug; title = d.title; draw(8); }
    } };
})();
