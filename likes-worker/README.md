# Счётчик лайков

Cloudflare Worker с одним Durable Object, бесплатный тариф. Код в `index.js`, настройки в `wrangler.jsonc`.

- `GET /likes` — числа всех кейсов.
- `POST /likes/<кейс>?n=5` — прибавить пачку тапов, до 100 за раз. Принимается только с адресов из `ORIGINS` и только для кейсов из `SLUGS`.
- С одного адреса не больше 900 лайков и 90 запросов в минуту. Сами адреса не сохраняются.

Новый кейс нужно добавить в `SLUGS` и выложить сервис заново: `npx wrangler deploy` из этой папки.
Сервис: https://serezhaok-likes.serezhaok.workers.dev. Адрес задаётся в `prototype/index.html`, в `window.LIKES_API`; с localhost лайки не отправляются.
