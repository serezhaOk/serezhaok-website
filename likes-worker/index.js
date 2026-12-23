/* Общий счётчик лайков. GET /likes — все числа, POST /likes/<кейс>?n=5 — прибавить пачку тапов.
   Числа лежат в одном Durable Object, поэтому одновременные лайки не теряются.
   Адреса посетителей не сохраняются: нужны только в памяти, чтобы ограничить частоту. */
import { DurableObject } from 'cloudflare:workers';

const BATCH = 100, PER_MINUTE = { likes: 900, calls: 90 };

export class Likes extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql; this.seen = new Map(); this.minute = 0;
    this.sql.exec('CREATE TABLE IF NOT EXISTS likes (slug TEXT PRIMARY KEY, n INTEGER NOT NULL)');
  }
  all() { return Object.fromEntries(this.sql.exec('SELECT slug, n FROM likes').toArray().map(r => [r.slug, r.n])); }
  add(slug, n, who) {
    const minute = Math.floor(Date.now() / 60000);
    if (minute !== this.minute) { this.minute = minute; this.seen.clear(); }
    const s = this.seen.get(who) || { likes: 0, calls: 0 };
    if (s.calls + 1 > PER_MINUTE.calls || s.likes + n > PER_MINUTE.likes) return null;
    s.calls++; s.likes += n; this.seen.set(who, s);
    return this.sql.exec('INSERT INTO likes VALUES (?, ?) ON CONFLICT (slug) DO UPDATE SET n = n + excluded.n RETURNING n', slug, n).one().n;
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '', known = env.ORIGINS.includes(origin);
    const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', Vary: 'Origin', ...(known && { 'Access-Control-Allow-Origin': origin }) } });
    const store = env.LIKES.getByName('all'), slug = url.pathname.match(/^\/likes\/([a-z0-9-]+)$/)?.[1];
    if (req.method === 'GET' && url.pathname === '/likes') {
      const all = await store.all();
      return reply(Object.fromEntries(env.SLUGS.filter(s => all[s]).map(s => [s, all[s]])));
    }
    if (req.method !== 'POST' || !slug) return reply({ error: 'not found' }, 404);
    if (!known) return reply({ error: 'origin' }, 403);
    if (!env.SLUGS.includes(slug)) return reply({ error: 'unknown case' }, 404);
    const n = Number(url.searchParams.get('n') ?? 1);
    if (!Number.isInteger(n) || n < 1 || n > BATCH) return reply({ error: 'n' }, 400);
    const total = await store.add(slug, n, req.headers.get('CF-Connecting-IP') || '');
    return total === null ? reply({ error: 'slow down' }, 429) : reply({ n: total });
  },
};
