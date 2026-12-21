import { DurableObject } from 'cloudflare:workers';
import type { Env } from './index';
import { pickProblems, MATCH_MS } from '../shared/problems';
import type { InitPlayer } from './match';

interface Waiter {
  cid: string;
  country: string;
  ip: string;
  joinedAt: number;
  matched?: boolean;
}

const SAME_COUNTRY_AFTER_MS = 5_000;
const RECORDED_AFTER_MS = 10_000;
const MIN_REPLAY_SOLVE_MS = 20_000;

function botPlan(): (number | null)[] {
  let t = 0;
  return [1, 2, 3].map((tier) => {
    t += [35_000, 60_000, 90_000][tier - 1] + Math.random() * tier * 45_000;
    return t < MATCH_MS ? Math.round(t) : null;
  });
}

export class Lobby extends DurableObject<Env> {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/stats') {
      const active = await this.activeMatches();
      const waiting = this.waiters().length;
      const playing = active.reduce((n, a) => n + a.humans, 0);
      return Response.json({ online: waiting + playing });
    }
    if (req.headers.get('upgrade') !== 'websocket') return new Response('Expected websocket', { status: 426 });
    const cid = (url.searchParams.get('cid') || '').slice(0, 64);
    if (!cid) return new Response('Missing cid', { status: 400 });

    for (const w of this.waiters()) {
      if (w.a.cid === cid) w.ws.close(4000, 'replaced');
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const waiter: Waiter = {
      cid,
      country: req.headers.get('x-country') || 'XX',
      ip: req.headers.get('x-ip') || '',
      joinedAt: Date.now(),
    };
    server.serializeAttachment(waiter);
    await this.tryPair();
    await this.ensureAlarm();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, msg: string | ArrayBuffer) {
    if (msg === 'ping') ws.send('pong');
  }

  async webSocketClose(ws: WebSocket) {
    try { ws.close(); } catch {}
  }

  async alarm() {
    await this.tryPair();
    await this.ensureAlarm();
  }

  private waiters() {
    return this.ctx
      .getWebSockets()
      .map((ws) => ({ ws, a: ws.deserializeAttachment() as Waiter }))
      .filter((x) => x.a && !x.a.matched && x.ws.readyState === WebSocket.OPEN)
      .sort((x, y) => x.a.joinedAt - y.a.joinedAt);
  }

  private async ensureAlarm() {
    if (this.waiters().length && !(await this.ctx.storage.getAlarm())) {
      await this.ctx.storage.setAlarm(Date.now() + 1000);
    }
  }

  private async activeMatches(): Promise<{ id: string; endsAt: number; humans: number }[]> {
    const list = ((await this.ctx.storage.get('active')) as { id: string; endsAt: number; humans: number }[]) || [];
    const now = Date.now();
    return list.filter((a) => a.endsAt > now);
  }

  private async tryPair() {
    const now = Date.now();
    const list = this.waiters();
    const claim = (x: (typeof list)[number]) => {
      x.a.matched = true;
      x.ws.serializeAttachment(x.a);
    };

    for (let i = 0; i < list.length; i++) {
      const x = list[i];
      if (x.a.matched) continue;
      const patient = now - x.a.joinedAt >= SAME_COUNTRY_AFTER_MS;
      const y =
        list.find((o) => !o.a.matched && o !== x && o.a.cid !== x.a.cid && o.a.country !== x.a.country) ||
        (patient ? list.find((o) => !o.a.matched && o !== x && o.a.cid !== x.a.cid && now - o.a.joinedAt >= SAME_COUNTRY_AFTER_MS) : undefined);
      if (!y) continue;
      claim(x);
      claim(y);
      await this.startMatch([x, y].map((w) => ({ kind: 'human', cid: w.a.cid, country: w.a.country, ip: w.a.ip })), [x.ws, y.ws]);
    }

    for (const x of list) {
      if (x.a.matched || now - x.a.joinedAt < RECORDED_AFTER_MS) continue;
      claim(x);
      const { results } = await this.env.DB.prepare(
        `SELECT country, problems, solves FROM (
           SELECT country, problems, solves FROM runs
           WHERE cid != ?1 AND n_solved > 0 AND counted = 1
           ORDER BY id DESC LIMIT 500
         ) ORDER BY (country != ?2) DESC, RANDOM() LIMIT 20`,
      )
        .bind(x.a.cid, x.a.country)
        .all<{ country: string; problems: string; solves: string }>();
      const rec = results.find((r) => (JSON.parse(r.solves) as (number | null)[]).every((t) => t === null || t >= MIN_REPLAY_SOLVE_MS));
      const me: InitPlayer = { kind: 'human', cid: x.a.cid, country: x.a.country, ip: x.a.ip };
      if (rec) {
        await this.startMatch(
          [me, { kind: 'recorded', country: rec.country, plan: JSON.parse(rec.solves) }],
          [x.ws],
          JSON.parse(rec.problems),
        );
      } else {
        await this.startMatch([me, { kind: 'bot', country: '', plan: botPlan() }], [x.ws]);
      }
    }
  }

  private async startMatch(players: InitPlayer[], sockets: WebSocket[], problems = pickProblems()) {
    const id = crypto.randomUUID();
    const stub = this.env.MATCH.get(this.env.MATCH.idFromName(id));
    await stub.init(id, problems, players);
    const active = await this.activeMatches();
    active.push({ id, endsAt: Date.now() + MATCH_MS + 10_000, humans: players.filter((p) => p.kind === 'human').length });
    await this.ctx.storage.put('active', active);
    sockets.forEach((ws, i) => {
      const opp = players[1 - i];
      try {
        ws.send(JSON.stringify({ type: 'matched', matchId: id, opponent: { kind: opp.kind, country: opp.country } }));
        ws.close(1000, 'matched');
      } catch {}
    });
  }
}
