import { useEffect, useMemo, useRef, useState } from 'react';
import { countryName, flag } from './countries';

type Kind = 'human' | 'recorded' | 'bot' | 'none';
interface Opp { kind: Kind; country: string }
interface MatchState {
  now: number;
  phase: 'q' | 'reveal' | 'done';
  round: number;
  rounds: number;
  roundAt: number;
  roundEndsAt: number;
  question: { lang: 'py' | 'js'; code: string; choices: string[] } | null;
  correct: number | null;
  reason?: 'all' | 'left';
  result?: 'win' | 'loss' | 'draw' | 'solo';
  me: { country: string; pick: number | null; marks: (boolean | null)[] };
  opp: Opp & { answered: boolean; pick: number | null; marks: (boolean | null)[]; away: boolean };
}
interface Row { country: string; points: number; games: number; wins: number; losses: number; draws: number; solves: number }
type Screen = { name: 'home' } | { name: 'queue' } | { name: 'match'; id: string; opp: Opp };

const wsUrl = (path: string) => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`;
const oppFlag = (o: Opp) => (o.kind === 'bot' ? '🤖' : o.kind === 'none' ? '' : flag(o.country));
const oppName = (o: Opp) =>
  o.kind === 'bot' ? 'Bot' : o.kind === 'none' ? 'Solo' : `${countryName(o.country)}${o.kind === 'recorded' ? ' (replay)' : ''}`;

function getCid() {
  let id = localStorage.getItem('cid');
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('cid', id);
  }
  return id;
}

interface Record { games: number; wins: number; losses: number }
const loadRecord = (): Record => JSON.parse(localStorage.getItem('record') || '{"games":0,"wins":0,"losses":0}');

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [country, setCountry] = useState('');

  useEffect(() => {
    fetch('/api/me').then((r) => r.json()).then((d: { country: string }) => setCountry(d.country)).catch(() => {});
  }, []);

  if (screen.name === 'queue')
    return <Queue onMatched={(id, opp) => setScreen({ name: 'match', id, opp })} onCancel={() => setScreen({ name: 'home' })} />;
  if (screen.name === 'match')
    return (
      <MatchView
        key={screen.id}
        id={screen.id}
        initialOpp={screen.opp}
        onAgain={() => setScreen({ name: 'queue' })}
        onHome={() => setScreen({ name: 'home' })}
      />
    );
  return <Home country={country} onPlay={() => setScreen({ name: 'queue' })} />;
}

function Home({ country, onPlay }: { country: string; onPlay: () => void }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [online, setOnline] = useState<number | null>(null);
  const record = useMemo(loadRecord, []);

  useEffect(() => {
    const load = () => {
      fetch('/api/leaderboard').then((r) => r.json()).then((d: { countries: Row[] }) => setRows(d.countries)).catch(() => {});
      fetch('/api/stats').then((r) => r.json()).then((d: { online: number }) => setOnline(d.online)).catch(() => {});
    };
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, []);

  return (
    <main className="home">
      <header className="brand">Code Cup</header>
      <h1>Which country codes best?</h1>
      <p className="lede">5 tiny snippets of code. Guess what each one prints, faster than a stranger from another country.</p>
      <div className="play">
        <button className="primary big" onClick={onPlay}>Play</button>
        <div className="meta">
          {country && <span>Playing for {flag(country)} {countryName(country)}</span>}
          {online !== null && online > 0 && <span>{online} playing now</span>}
          {record.games > 0 && <span>You: {record.wins}W {record.losses}L</span>}
        </div>
      </div>
      <Leaderboard rows={rows} mine={country} />
    </main>
  );
}

function Leaderboard({ rows, mine }: { rows: Row[] | null; mine: string }) {
  return (
    <section className="board">
      <h2>World ranking</h2>
      {rows === null ? (
        <p className="muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="muted">No games yet. Play the first one for your country.</p>
      ) : (
        <table>
          <thead>
            <tr><th>#</th><th>Country</th><th className="num">Points</th><th className="num">Games</th><th className="num">Win rate</th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.country} className={r.country === mine ? 'mine' : ''}>
                <td className="rank">{i + 1}</td>
                <td>{flag(r.country)} {countryName(r.country)}</td>
                <td className="num strong">{r.points.toLocaleString()}</td>
                <td className="num">{r.games.toLocaleString()}</td>
                <td className="num">{r.wins + r.losses > 0 ? Math.round((100 * r.wins) / (r.wins + r.losses)) + '%' : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="muted small">A right answer is 1 point for your country. A win is 2 more.</p>
    </section>
  );
}

function Queue({ onMatched, onCancel }: { onMatched: (id: string, opp: Opp) => void; onCancel: () => void }) {
  const [secs, setSecs] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let done = false;
    const ws = new WebSocket(wsUrl(`/api/lobby?cid=${getCid()}`));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.type === 'matched') {
        done = true;
        onMatched(m.matchId, m.opponent);
      }
    };
    ws.onclose = () => !done && setFailed(true);
    const t0 = Date.now();
    const t = setInterval(() => setSecs(Math.floor((Date.now() - t0) / 1000)), 250);
    return () => {
      done = true;
      clearInterval(t);
      ws.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <main className="center">
      {failed ? (
        <>
          <h2>Couldn't connect</h2>
          <button className="primary" onClick={onCancel}>Back</button>
        </>
      ) : (
        <>
          <div className="spinner" />
          <h2>Finding a stranger…</h2>
          <p className="muted">{secs}s</p>
          <button className="ghost" onClick={onCancel}>Cancel</button>
        </>
      )}
    </main>
  );
}

function Marks({ marks, round }: { marks: (boolean | null)[]; round: number }) {
  return (
    <span className="marks">
      {marks.map((m, i) => <i key={i} className={m === true ? 'ok' : m === false ? 'no' : i === round ? 'now' : ''} />)}
    </span>
  );
}

function MatchView({ id, initialOpp, onAgain, onHome }: { id: string; initialOpp: Opp; onAgain: () => void; onHome: () => void }) {
  const [st, setSt] = useState<MatchState | null>(null);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [tapped, setTapped] = useState<{ round: number; pick: number } | null>(null);
  const [lost, setLost] = useState(false);
  const ws = useRef<WebSocket | null>(null);
  const recorded = useRef(false);

  useEffect(() => {
    let closed = false;
    let firstDrop = 0;
    const connect = () => {
      const s = new WebSocket(wsUrl(`/api/match/${id}?cid=${getCid()}`));
      ws.current = s;
      s.onopen = () => { firstDrop = 0; setLost(false); };
      s.onmessage = (e) => {
        if (e.data === 'pong') return;
        const m = JSON.parse(e.data) as MatchState;
        setOffset(m.now - Date.now());
        setSt(m);
        if (m.phase === 'done') closed = true;
      };
      s.onclose = () => {
        if (closed) return;
        firstDrop ||= Date.now();
        setLost(true);
        if (Date.now() - firstDrop < 15_000) setTimeout(connect, 1000);
      };
    };
    connect();
    const ping = setInterval(() => ws.current?.readyState === WebSocket.OPEN && ws.current.send('ping'), 20_000);
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => {
      closed = true;
      clearInterval(t);
      clearInterval(ping);
      ws.current?.close();
    };
  }, [id]);

  useEffect(() => {
    if (st?.phase !== 'done' || recorded.current) return;
    recorded.current = true;
    if (st.result === 'solo') return;
    const r = loadRecord();
    r.games++;
    if (st.result === 'win') r.wins++;
    if (st.result === 'loss') r.losses++;
    localStorage.setItem('record', JSON.stringify(r));
  }, [st?.phase, st?.result]);

  if (!st) {
    return <main className="center"><div className="spinner" /><p className="muted">{lost ? 'Reconnecting…' : 'Joining…'}</p></main>;
  }

  const serverNow = now + offset;
  const opp = st.opp;
  const myScore = st.me.marks.filter((m) => m === true).length;
  const oppScore = opp.marks.filter((m) => m === true).length;
  const myPick = st.me.pick ?? (tapped?.round === st.round ? tapped.pick : null);
  const live = st.phase === 'q' && st.question !== null;
  const roundLen = st.roundEndsAt - st.roundAt;
  const frac = st.phase === 'q' ? Math.max(0, Math.min(1, (st.roundEndsAt - serverNow) / roundLen)) : 0;
  const countdown = st.round === 0 && st.phase === 'q' ? Math.ceil((st.roundAt - serverNow) / 1000) : 0;

  const answer = (pick: number) => {
    if (!live || myPick !== null || serverNow < st.roundAt) return;
    setTapped({ round: st.round, pick });
    ws.current?.send(JSON.stringify({ type: 'answer', round: st.round, pick }));
  };

  const status =
    st.phase === 'q' && myPick === null ? 'What does this print?' :
    st.correct === null ? 'Locked in' :
    myPick === st.correct ? 'Correct' :
    myPick === null ? 'Too slow' : 'Wrong';

  return (
    <main className="match">
      <div className="bar">
        <div className="side">
          <span className="flag">{flag(st.me.country)}</span>
          <span className="pts">{myScore}</span>
          <Marks marks={st.me.marks} round={st.round} />
        </div>
        <div className="round">{Math.min(st.round + 1, st.rounds)}/{st.rounds}</div>
        <div className="side right">
          <Marks marks={opp.marks} round={st.round} />
          <span className="pts">{oppScore}</span>
          <span className="flag">{oppFlag(initialOpp)}</span>
        </div>
      </div>
      <div className="sub">
        <span>You</span>
        <span className={opp.answered && st.phase === 'q' ? 'locked' : ''}>
          {opp.away && st.phase !== 'done' ? 'Away' : opp.answered && st.phase === 'q' ? 'Answered' : oppName(initialOpp)}
        </span>
      </div>
      <div className="timebar"><i style={{ transform: `scaleX(${frac})` }} /></div>

      <section className="stage">
        <p className={'status ' + (status === 'Correct' ? 'good' : status === 'Wrong' || status === 'Too slow' ? 'bad' : '')}>{status}</p>
        {st.question && (
          <div className="snippet">
            <span className="lang">{st.question.lang === 'py' ? 'Python' : 'JavaScript'}</span>
            <pre>{st.question.code}</pre>
          </div>
        )}
        <div className="choices">
          {(st.question?.choices ?? ['', '', '', '']).map((c, i) => {
            const cls = [
              'choice',
              myPick === i ? 'mine' : '',
              st.correct === i ? 'right' : '',
              st.correct !== null && myPick === i && i !== st.correct ? 'wrong' : '',
            ].join(' ');
            return (
              <button key={i} className={cls} onClick={() => answer(i)} disabled={!live || myPick !== null}>
                <code>{c}</code>
                {opp.pick === i && <span className="opp-pick">{oppFlag(initialOpp)}</span>}
              </button>
            );
          })}
        </div>
      </section>

      {countdown > 0 && st.phase === 'q' && (
        <div className="overlay">
          <div className="vs">
            <span>{flag(st.me.country)}</span>
            <span className="muted">vs</span>
            <span>{oppFlag(initialOpp)}</span>
          </div>
          <div className="count">{countdown}</div>
          <p className="muted">{oppName(initialOpp)}</p>
        </div>
      )}
      {lost && st.phase !== 'done' && <div className="toast warn">Reconnecting…</div>}
      {st.phase === 'done' && (
        <Result st={st} opp={initialOpp} myCount={myScore} oppCount={oppScore} onAgain={onAgain} onHome={onHome} />
      )}
    </main>
  );
}

function Result({ st, opp, myCount, oppCount, onAgain, onHome }: {
  st: MatchState; opp: Opp; myCount: number; oppCount: number; onAgain: () => void; onHome: () => void;
}) {
  const r = st.result!;
  const title = r === 'win' ? 'You won' : r === 'loss' ? 'You lost' : r === 'draw' ? 'Draw' : 'Done';
  const points = myCount + (r === 'win' ? 2 : 0);
  const note =
    st.reason === 'left' && r === 'win' ? 'The stranger left.' :
    st.reason === 'left' && r === 'loss' ? 'You left the match.' :
    r === 'draw' && myCount > 0 ? 'Same score, same speed.' : '';
  const share = async () => {
    const where = `${flag(opp.country)} ${countryName(opp.country)}`;
    const text =
      opp.kind === 'bot' ? `I ${r === 'win' ? 'beat' : r === 'loss' ? 'lost to' : 'tied'} the Code Cup bot ${myCount}–${oppCount}.` :
      r === 'win' ? `I beat a stranger from ${where} ${myCount}–${oppCount} at reading code.` :
      r === 'loss' ? `A stranger from ${where} beat me ${oppCount}–${myCount} at reading code.` :
      `I got ${myCount} of 5 for ${flag(st.me.country)} ${countryName(st.me.country)}.`;
    const data = { text: `${text} Play for your country:`, url: location.origin };
    if (navigator.share) await navigator.share(data).catch(() => {});
    else await navigator.clipboard.writeText(`${data.text} ${data.url}`);
  };
  return (
    <div className="overlay">
      <div className="card">
        <h2>{title}</h2>
        <div className="score">
          <span>{flag(st.me.country)} {myCount}</span>
          <span className="muted">–</span>
          <span>{oppCount} {oppFlag(opp)}</span>
        </div>
        <p>+{points} {points === 1 ? 'point' : 'points'} for {flag(st.me.country)} {countryName(st.me.country)}</p>
        {note && <p className="muted">{note}</p>}
        <div className="row">
          <button className="primary" onClick={onAgain}>Play again</button>
          <button className="ghost" onClick={share}>Share</button>
        </div>
        <button className="link" onClick={onHome}>World ranking</button>
      </div>
    </div>
  );
}
