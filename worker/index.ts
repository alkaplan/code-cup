import { Lobby } from './lobby';
import { Match } from './match';
export { Lobby, Match };

export interface Env {
  DB: D1Database;
  LOBBY: DurableObjectNamespace<Lobby>;
  MATCH: DurableObjectNamespace<Match>;
  ASSETS: Fetcher;
}

const json = (data: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json', ...headers } });

async function ipHash(ip: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('codecup:' + ip));
  return [...new Uint8Array(buf).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function withIdentity(req: Request, country: string, ip: string): Request {
  const r = new Request(req);
  r.headers.set('x-country', country);
  r.headers.set('x-ip', ip);
  return r;
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const country = ((req as any).cf?.country as string | undefined) || 'XX';

    if (url.pathname === '/api/me') return json({ country });

    if (url.pathname === '/api/lobby') {
      const ip = await ipHash(req.headers.get('cf-connecting-ip') || '');
      return env.LOBBY.get(env.LOBBY.idFromName('global')).fetch(withIdentity(req, country, ip));
    }

    const m = url.pathname.match(/^\/api\/match\/([0-9a-f-]{36})$/);
    if (m) {
      const ip = await ipHash(req.headers.get('cf-connecting-ip') || '');
      return env.MATCH.get(env.MATCH.idFromName(m[1])).fetch(withIdentity(req, country, ip));
    }

    if (url.pathname === '/api/stats') {
      return env.LOBBY.get(env.LOBBY.idFromName('global')).fetch('https://lobby/stats');
    }

    if (url.pathname === '/api/leaderboard') {
      const cache = (caches as unknown as { default: Cache }).default;
      const key = new Request(url.origin + '/api/leaderboard');
      const hit = await cache.match(key);
      if (hit) return hit;
      const { results } = await env.DB.prepare(
        `SELECT country, points, games, wins, losses, draws, solves FROM countries
         WHERE country NOT IN ('XX','T1') ORDER BY points DESC, wins DESC LIMIT 200`,
      ).all();
      const res = json({ countries: results }, { 'cache-control': 'public, max-age=15' });
      ctx.waitUntil(cache.put(key, res.clone()));
      return res;
    }

    if (url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
