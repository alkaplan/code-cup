import { DurableObject } from 'cloudflare:workers';
import type { Env } from './index';
import { MATCH_MS, PROBLEMS_PER_MATCH } from '../shared/problems';

export type Kind = 'human' | 'recorded' | 'none';
export interface InitPlayer {
  kind: Kind;
  country: string;
  cid?: string;
  ip?: string;
  plan?: (number | null)[];
}
interface Player extends InitPlayer {
  solves: (number | null)[];
  joined: boolean;
  leftAt?: number;
}
interface State {
  id: string;
  problems: string[];
  startAt: number;
  endsAt: number;
  players: Player[];
  status: 'live' | 'done';
  winner?: number | null;
  reason?: 'all' | 'time' | 'left';
}

const COUNTDOWN_MS = 4_000;
const NO_SHOW_MS = 15_000;
const RECONNECT_MS = 20_000;
const MIN_SOLVE_MS = 5_000;
const DAILY_CAP = 40;

const solvedCount = (p: Player) => p.solves.filter((t) => t !== null).length;
const lastSolve = (p: Player) => Math.max(0, ...p.solves.map((t) => t ?? 0));

export class Match extends DurableObject<Env> {
  private state?: State;

  private async load(): Promise<State | undefined> {
    if (!this.state) this.state = await this.ctx.storage.get<State>('s');
    return this.state;
  }

  private async save() {
    await this.ctx.storage.put('s', this.state);
  }

  async init(id: string, problems: string[], players: InitPlayer[]) {
    const now = Date.now();
    this.state = {
      id,
      problems: problems.slice(0, PROBLEMS_PER_MATCH),
      startAt: now + COUNTDOWN_MS,
      endsAt: now + COUNTDOWN_MS + MATCH_MS,
      players: players.map((p) => ({ ...p, solves: problems.map(() => null), joined: p.kind !== 'human' })),
      status: 'live',
    };
    await this.save();
    await this.schedule();
  }

  async fetch(req: Request): Promise<Response> {
    const s = await this.load();
    if (!s) return new Response('No such match', { status: 404 });
    if (req.headers.get('upgrade') !== 'websocket') return new Response('Expected websocket', { status: 426 });
    const cid = new URL(req.url).searchParams.get('cid');
    const slot = s.players.findIndex((p) => p.kind === 'human' && p.cid === cid);
    if (slot < 0) return new Response('Not in this match', { status: 403 });
    for (const ws of this.ctx.getWebSockets(String(slot))) {
      try { ws.close(4000, 'replaced'); } catch {}
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, [String(slot)]);
    const p = s.players[slot];
    p.joined = true;
    p.leftAt = undefined;
    await this.save();
    this.sendState(server, slot);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (raw === 'ping') return ws.send('pong');
    const s = await this.load();
    if (!s || s.status !== 'live') return;
    const slot = Number(this.ctx.getTags(ws)[0]);
    const me = s.players[slot];
    let msg: { type?: string; idx?: number };
    try { msg = JSON.parse(String(raw)); } catch { return; }
    const now = Date.now();
    if (msg.type === 'solve') {
      const idx = msg.idx;
      if (typeof idx !== 'number' || idx < 0 || idx >= s.problems.length || me.solves[idx] !== null) return;
      const elapsed = now - s.startAt;
      if (elapsed < MIN_SOLVE_MS || now > s.endsAt) return;
      me.solves[idx] = elapsed;
      if (solvedCount(me) === s.problems.length) return this.finish(slot, 'all');
      await this.save();
      this.broadcast();
    } else if (msg.type === 'leave') {
      me.leftAt = now - RECONNECT_MS;
      await this.tick();
    }
  }

  async webSocketClose(ws: WebSocket) {
    try { ws.close(); } catch {}
    const s = await this.load();
    if (!s || s.status !== 'live') return;
    const slot = Number(this.ctx.getTags(ws)[0]);
    if (this.ctx.getWebSockets(String(slot)).some((w) => w !== ws && w.readyState === WebSocket.OPEN)) return;
    s.players[slot].leftAt ??= Date.now();
    await this.save();
    await this.schedule();
  }

  async alarm() {
    await this.tick();
  }

  private async tick() {
    const s = await this.load();
    if (!s || s.status !== 'live') return;
    const now = Date.now();
    const elapsed = now - s.startAt;
    let changed = false;

    for (const p of s.players) {
      if (p.kind !== 'recorded' || !p.plan) continue;
      p.plan.forEach((t, i) => {
        if (t !== null && t <= elapsed && p.solves[i] === null) {
          p.solves[i] = t;
          changed = true;
        }
      });
    }
    const allDone = s.players.findIndex((p) => solvedCount(p) === s.problems.length);
    if (allDone >= 0) return this.finish(allDone, 'all');

    const gone = s.players.map(
      (p) => p.kind === 'human' && ((p.leftAt !== undefined && now - p.leftAt >= RECONNECT_MS) || (!p.joined && now - s.startAt >= NO_SHOW_MS)),
    );
    if (gone.some(Boolean)) {
      const stayed = s.players.findIndex((p, i) => !gone[i] && p.kind !== 'none');
      return this.finish(stayed >= 0 ? stayed : null, 'left');
    }
    if (now >= s.endsAt) return this.finish(this.leader(s), 'time');

    if (changed) {
      await this.save();
      this.broadcast();
    }
    await this.schedule();
  }

  private leader(s: State): number | null {
    const [a, b] = s.players;
    if (b.kind === 'none') return null;
    const ca = solvedCount(a), cb = solvedCount(b);
    if (ca !== cb) return ca > cb ? 0 : 1;
    if (ca === 0) return null;
    const ta = lastSolve(a), tb = lastSolve(b);
    return ta === tb ? null : ta < tb ? 0 : 1;
  }

  private async schedule() {
    const s = this.state;
    if (!s || s.status !== 'live') return;
    const times = [s.endsAt, s.startAt + NO_SHOW_MS];
    for (const p of s.players) {
      if (p.leftAt !== undefined) times.push(p.leftAt + RECONNECT_MS);
      p.plan?.forEach((t, i) => { if (t !== null && p.solves[i] === null) times.push(s.startAt + t); });
    }
    const now = Date.now();
    const next = Math.min(...times.filter((t) => t > now - 1000));
    await this.ctx.storage.setAlarm(Math.max(next, now + 50));
  }

  private async finish(winner: number | null, reason: State['reason']) {
    const s = this.state!;
    if (s.status === 'done') return;
    s.status = 'done';
    s.winner = s.players[1].kind === 'none' ? null : winner;
    s.reason = reason;
    await this.save();
    this.broadcast();
    await this.ctx.storage.deleteAlarm();
    try {
      await this.record();
    } catch (e) {
      console.error('record failed', e);
    }
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.close(1000, 'done'); } catch {}
    }
  }

  private async record() {
    const s = this.state!;
    const db = this.env.DB;
    const now = Date.now();
    const dayAgo = now - 86_400_000;
    const stmts: D1PreparedStatement[] = [];
    for (let i = 0; i < s.players.length; i++) {
      const p = s.players[i];
      if (p.kind !== 'human' || !p.joined) continue;
      const opp = s.players[1 - i];
      const result = opp.kind === 'none' ? 'solo' : s.winner === null ? 'draw' : s.winner === i ? 'win' : 'loss';
      const recent = await db
        .prepare('SELECT COUNT(*) AS n FROM runs WHERE (cid = ?1 OR ip_hash = ?2) AND created_at > ?3 AND counted = 1')
        .bind(p.cid, p.ip, dayAgo)
        .first<number>('n');
      const counted = (recent ?? 0) < DAILY_CAP && p.country !== 'XX' ? 1 : 0;
      const n = solvedCount(p);
      stmts.push(
        db.prepare(
          `INSERT INTO runs (match_id, cid, ip_hash, country, opp_country, opp_kind, problems, solves, n_solved, result, counted, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)`,
        ).bind(s.id, p.cid, p.ip, p.country, opp.country, opp.kind, JSON.stringify(s.problems), JSON.stringify(p.solves), n, result, counted, now),
      );
      if (counted) {
        const win = result === 'win' ? 1 : 0;
        stmts.push(
          db.prepare(
            `INSERT INTO countries (country, points, games, wins, losses, draws, solves) VALUES (?1, ?2, 1, ?3, ?4, ?5, ?6)
             ON CONFLICT(country) DO UPDATE SET points = points + ?2, games = games + 1, wins = wins + ?3,
               losses = losses + ?4, draws = draws + ?5, solves = solves + ?6`,
          ).bind(p.country, n + 2 * win, win, result === 'loss' ? 1 : 0, result === 'draw' ? 1 : 0, n),
        );
      }
    }
    if (stmts.length) await db.batch(stmts);
  }

  private view(slot: number) {
    const s = this.state!;
    const me = s.players[slot], opp = s.players[1 - slot];
    return {
      type: 'state',
      now: Date.now(),
      problems: s.problems,
      startAt: s.startAt,
      endsAt: s.endsAt,
      status: s.status,
      reason: s.reason,
      result: s.status === 'done' ? (opp.kind === 'none' ? 'solo' : s.winner === null ? 'draw' : s.winner === slot ? 'win' : 'loss') : undefined,
      me: { country: me.country, solves: me.solves },
      opp: { kind: opp.kind, country: opp.country, solves: opp.solves, away: opp.leftAt !== undefined },
    };
  }

  private sendState(ws: WebSocket, slot: number) {
    try { ws.send(JSON.stringify(this.view(slot))); } catch {}
  }

  private broadcast() {
    for (const ws of this.ctx.getWebSockets()) this.sendState(ws, Number(this.ctx.getTags(ws)[0]));
  }
}
