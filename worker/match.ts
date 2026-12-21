import { DurableObject } from 'cloudflare:workers';
import type { Env } from './index';
import { BY_ID, COUNTDOWN_MS, REVEAL_MS, ROUND_MS, ROUNDS } from './questions';

export type Kind = 'human' | 'recorded' | 'bot' | 'none';
export interface Planned { t: number; c: boolean }
export interface InitPlayer {
  kind: Kind;
  country: string;
  cid?: string;
  ip?: string;
  plan?: (Planned | null)[];
}
interface Answer { pick: number; t: number }
interface Player extends InitPlayer {
  answers: (Answer | null)[];
  joined: boolean;
  leftAt?: number;
}
interface State {
  id: string;
  qids: string[];
  choices: string[][];
  correct: number[];
  startAt: number;
  round: number;
  roundAt: number;
  phase: 'q' | 'reveal' | 'done';
  revealUntil: number;
  players: Player[];
  winner?: number | null;
  reason?: 'all' | 'left';
}

const NO_SHOW_MS = 8_000;
const RECONNECT_MS = 10_000;
const MIN_ANSWER_MS = 300;
const DAILY_CAP = 300;

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const isRight = (s: State, a: Answer | null, r: number) => !!a && a.pick === s.correct[r];
const score = (s: State, p: Player) => p.answers.filter((a, r) => isRight(s, a, r)).length;
const speed = (s: State, p: Player) => p.answers.reduce((n, a, r) => n + (isRight(s, a, r) ? a!.t : 0), 0);

export class Match extends DurableObject<Env> {
  private state?: State;

  private async load(): Promise<State | undefined> {
    if (!this.state) this.state = await this.ctx.storage.get<State>('s');
    return this.state;
  }

  private async save() {
    await this.ctx.storage.put('s', this.state);
  }

  async init(id: string, qids: string[], players: InitPlayer[]) {
    const now = Date.now();
    const choices: string[][] = [];
    const correct: number[] = [];
    for (const qid of qids) {
      const order = shuffle([0, 1, 2, 3]);
      choices.push(order.map((i) => BY_ID.get(qid)!.choices[i]));
      correct.push(order.indexOf(0));
    }
    const startAt = now + COUNTDOWN_MS;
    this.state = {
      id,
      qids,
      choices,
      correct,
      startAt,
      round: 0,
      roundAt: startAt,
      phase: 'q',
      revealUntil: 0,
      players: players.map((p) => ({ ...p, answers: qids.map(() => null), joined: p.kind !== 'human' })),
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
    if (!s || s.phase === 'done') return;
    const slot = Number(this.ctx.getTags(ws)[0]);
    const me = s.players[slot];
    let msg: { type?: string; round?: number; pick?: number };
    try { msg = JSON.parse(String(raw)); } catch { return; }
    const now = Date.now();
    if (msg.type === 'answer') {
      const { round, pick } = msg;
      if (s.phase !== 'q' || round !== s.round || typeof pick !== 'number' || pick < 0 || pick > 3) return;
      const t = now - s.roundAt;
      if (t < MIN_ANSWER_MS || me.answers[round] !== null) return;
      me.answers[round] = { pick, t: Math.min(t, ROUND_MS) };
      await this.tick(true);
    } else if (msg.type === 'leave') {
      me.leftAt = now - RECONNECT_MS;
      await this.tick(true);
    }
  }

  async webSocketClose(ws: WebSocket) {
    try { ws.close(); } catch {}
    const s = await this.load();
    if (!s || s.phase === 'done') return;
    const slot = Number(this.ctx.getTags(ws)[0]);
    if (this.ctx.getWebSockets(String(slot)).some((w) => w !== ws && w.readyState === WebSocket.OPEN)) return;
    s.players[slot].leftAt ??= Date.now();
    await this.save();
    await this.schedule();
  }

  async alarm() {
    await this.tick(true);
  }

  private async tick(changed = false) {
    const s = await this.load();
    if (!s || s.phase === 'done') return;
    const now = Date.now();

    const gone = s.players.map(
      (p) => p.kind === 'human' && ((p.leftAt !== undefined && now - p.leftAt >= RECONNECT_MS) || (!p.joined && now - s.startAt >= NO_SHOW_MS)),
    );
    if (gone.some(Boolean)) {
      const stayed = s.players.findIndex((p, i) => !gone[i] && p.kind !== 'none');
      return this.finish(stayed >= 0 ? stayed : null, 'left');
    }

    for (let guard = 0; guard < ROUNDS * 2 + 2; guard++) {
      if (s.phase === 'q') {
        if (now < s.roundAt) break;
        const r = s.round;
        for (const p of s.players) {
          const plan = p.plan?.[r];
          if (!plan || p.answers[r] !== null || now - s.roundAt < plan.t) continue;
          const wrong = [0, 1, 2, 3].filter((i) => i !== s.correct[r]);
          p.answers[r] = { pick: plan.c ? s.correct[r] : wrong[Math.floor(Math.random() * 3)], t: plan.t };
          changed = true;
        }
        const allIn = s.players.every((p) => p.kind === 'none' || p.answers[r] !== null);
        const deadline = s.roundAt + ROUND_MS;
        if (!allIn && now < deadline) break;
        s.phase = 'reveal';
        s.revealUntil = Math.min(now, deadline) + REVEAL_MS;
        changed = true;
      }
      if (s.phase === 'reveal') {
        if (now < s.revealUntil) break;
        if (s.round + 1 >= ROUNDS) return this.finish(this.leader(s), 'all');
        s.round++;
        s.roundAt = s.revealUntil;
        s.phase = 'q';
        changed = true;
      }
    }

    if (changed) {
      await this.save();
      this.broadcast();
    }
    await this.schedule();
  }

  private leader(s: State): number | null {
    const [a, b] = s.players;
    if (b.kind === 'none') return null;
    const ca = score(s, a), cb = score(s, b);
    if (ca !== cb) return ca > cb ? 0 : 1;
    if (ca === 0) return null;
    const ta = speed(s, a), tb = speed(s, b);
    return ta === tb ? null : ta < tb ? 0 : 1;
  }

  private async schedule() {
    const s = this.state;
    if (!s || s.phase === 'done') return;
    const times = [s.startAt + NO_SHOW_MS];
    if (s.phase === 'q') {
      times.push(s.roundAt, s.roundAt + ROUND_MS);
      for (const p of s.players) {
        const plan = p.plan?.[s.round];
        if (plan && p.answers[s.round] === null) times.push(s.roundAt + plan.t);
      }
    } else times.push(s.revealUntil);
    for (const p of s.players) if (p.leftAt !== undefined) times.push(p.leftAt + RECONNECT_MS);
    const now = Date.now();
    const next = Math.min(...times.filter((t) => t > now));
    await this.ctx.storage.setAlarm(Number.isFinite(next) ? next : now + 50);
  }

  private async finish(winner: number | null, reason: State['reason']) {
    const s = this.state!;
    if (s.phase === 'done') return;
    s.phase = 'done';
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
      const n = score(s, p);
      const plan: (Planned | null)[] = p.answers.map((a, r) => (a ? { t: a.t, c: isRight(s, a, r) } : null));
      stmts.push(
        db.prepare(
          `INSERT INTO runs (match_id, cid, ip_hash, country, opp_country, opp_kind, problems, solves, n_solved, result, counted, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)`,
        ).bind(s.id, p.cid, p.ip, p.country, opp.country, opp.kind, JSON.stringify(s.qids), JSON.stringify(plan), n, result, counted, now),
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
    const now = Date.now();
    const r = s.round;
    const shown = s.phase !== 'q' || now >= s.roundAt;
    const revealed = (i: number) => i < r || s.phase !== 'q';
    const q = BY_ID.get(s.qids[r])!;
    return {
      type: 'state',
      now,
      phase: s.phase,
      round: r,
      rounds: ROUNDS,
      roundAt: s.roundAt,
      roundEndsAt: s.roundAt + ROUND_MS,
      question: shown ? { lang: q.lang, code: q.code, choices: s.choices[r] } : null,
      correct: s.phase !== 'q' ? s.correct[r] : me.answers[r] ? s.correct[r] : null,
      reason: s.reason,
      result: s.phase === 'done' ? (opp.kind === 'none' ? 'solo' : s.winner === null ? 'draw' : s.winner === slot ? 'win' : 'loss') : undefined,
      me: {
        country: me.country,
        pick: me.answers[r]?.pick ?? null,
        marks: me.answers.map((a, i) => (a || revealed(i) ? (i <= r ? isRight(s, a, i) : null) : null)),
      },
      opp: {
        kind: opp.kind,
        country: opp.country,
        answered: opp.answers[r] !== null,
        pick: s.phase !== 'q' ? opp.answers[r]?.pick ?? null : null,
        marks: opp.answers.map((a, i) => (revealed(i) && i <= r ? isRight(s, a, i) : null)),
        away: opp.leftAt !== undefined,
      },
    };
  }

  private sendState(ws: WebSocket, slot: number) {
    try { ws.send(JSON.stringify(this.view(slot))); } catch {}
  }

  private broadcast() {
    for (const ws of this.ctx.getWebSockets()) this.sendState(ws, Number(this.ctx.getTags(ws)[0]));
  }
}
