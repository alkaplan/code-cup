import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BY_ID, MATCH_MS, type Problem } from '../shared/problems';
import { countryName, flag } from './countries';
import Editor from './Editor';
import { call, fmt, runCode, starter, warm, type Lang, type RunResult } from './runner';

type Kind = 'human' | 'recorded' | 'bot' | 'none';
const oppFlag = (o: { kind: Kind; country: string }) => (o.kind === 'bot' ? '🤖' : o.kind === 'none' ? '' : flag(o.country));
interface MatchState {
  now: number;
  problems: string[];
  startAt: number;
  endsAt: number;
  status: 'live' | 'done';
  reason?: 'all' | 'time' | 'left';
  result?: 'win' | 'loss' | 'draw' | 'solo';
  me: { country: string; solves: (number | null)[] };
  opp: { kind: Kind; country: string; solves: (number | null)[]; away: boolean };
}
interface Row { country: string; points: number; games: number; wins: number; losses: number; draws: number; solves: number }
type Screen = { name: 'home' } | { name: 'queue' } | { name: 'match'; id: string; opp: { kind: Kind; country: string } };

const wsUrl = (path: string) => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`;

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
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('lang') as Lang) || 'py');
  const [country, setCountry] = useState('');
  const setLang = (l: Lang) => {
    localStorage.setItem('lang', l);
    setLangState(l);
    warm(l);
  };

  useEffect(() => {
    fetch('/api/me').then((r) => r.json()).then((d: { country: string }) => setCountry(d.country)).catch(() => {});
    warm(lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (screen.name === 'queue')
    return <Queue onMatched={(id, opp) => setScreen({ name: 'match', id, opp })} onCancel={() => setScreen({ name: 'home' })} />;
  if (screen.name === 'match')
    return (
      <MatchView
        key={screen.id}
        id={screen.id}
        lang={lang}
        setLang={setLang}
        initialOpp={screen.opp}
        onAgain={() => setScreen({ name: 'queue' })}
        onHome={() => setScreen({ name: 'home' })}
      />
    );
  return <Home country={country} lang={lang} setLang={setLang} onPlay={() => setScreen({ name: 'queue' })} />;
}

function LangPicker({ lang, setLang }: { lang: Lang; setLang: (l: Lang) => void }) {
  return (
    <div className="seg" role="radiogroup">
      {(['py', 'js'] as Lang[]).map((l) => (
        <button key={l} role="radio" aria-checked={lang === l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>
          {l === 'py' ? 'Python' : 'JavaScript'}
        </button>
      ))}
    </div>
  );
}

function Home({ country, lang, setLang, onPlay }: { country: string; lang: Lang; setLang: (l: Lang) => void; onPlay: () => void }) {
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
      <p className="lede">Race a stranger from another country on 3 easy coding problems. Every solve counts for your country.</p>
      <div className="play">
        <LangPicker lang={lang} setLang={setLang} />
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
      <p className="muted small">A solved problem is 1 point for your country. A win is 2 more.</p>
    </section>
  );
}

function Queue({ onMatched, onCancel }: { onMatched: (id: string, opp: { kind: Kind; country: string }) => void; onCancel: () => void }) {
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

function Dots({ solves }: { solves: (number | null)[] }) {
  return (
    <span className="dots">
      {solves.map((t, i) => <i key={i} className={t !== null ? 'on' : ''} />)}
    </span>
  );
}

function oppLabel(o: { kind: Kind; country: string }) {
  if (o.kind === 'none') return 'Solo run';
  if (o.kind === 'bot') return 'Bot';
  const who = `Stranger from ${countryName(o.country)}`;
  return o.kind === 'recorded' ? `${who} (recorded)` : who;
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function MatchView({ id, lang, setLang, initialOpp, onAgain, onHome }: {
  id: string; lang: Lang; setLang: (l: Lang) => void; initialOpp: { kind: Kind; country: string }; onAgain: () => void; onHome: () => void;
}) {
  const [st, setSt] = useState<MatchState | null>(null);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [cur, setCur] = useState(0);
  const [codes, setCodes] = useState<{ [k: string]: string }>({});
  const [out, setOut] = useState<{ [k: number]: (RunResult & { kind: 'run' | 'submit' }) | undefined }>({});
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [lost, setLost] = useState(false);
  const ws = useRef<WebSocket | null>(null);
  const prevOpp = useRef(0);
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
        const m = JSON.parse(e.data) as MatchState & { type: string };
        setOffset(m.now - Date.now());
        setSt(m);
        if (m.status === 'done') closed = true;
      };
      s.onclose = () => {
        if (closed) return;
        firstDrop ||= Date.now();
        if (Date.now() - firstDrop > 20_000) return setLost(true);
        setLost(true);
        setTimeout(connect, 1500);
      };
    };
    connect();
    const ping = setInterval(() => ws.current?.readyState === WebSocket.OPEN && ws.current.send('ping'), 25_000);
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => {
      closed = true;
      clearInterval(t);
      clearInterval(ping);
      ws.current?.close();
    };
  }, [id]);

  const opp = st?.opp ?? { ...initialOpp, solves: [null, null, null], away: false };
  const oppSolved = opp.solves.filter((x) => x !== null).length;
  useEffect(() => {
    if (oppSolved > prevOpp.current && st?.status === 'live') {
      setToast(`${initialOpp.kind === 'bot' ? '🤖 Bot' : flag(opp.country) + ' Stranger'} solved ${oppSolved} of 3`);
      const t = setTimeout(() => setToast(''), 2500);
      prevOpp.current = oppSolved;
      return () => clearTimeout(t);
    }
    prevOpp.current = oppSolved;
  }, [oppSolved, st?.status, opp.country, initialOpp.kind]);

  useEffect(() => {
    if (st?.status !== 'done' || recorded.current) return;
    recorded.current = true;
    if (st.result === 'solo') return;
    const r = loadRecord();
    r.games++;
    if (st.result === 'win') r.wins++;
    if (st.result === 'loss') r.losses++;
    localStorage.setItem('record', JSON.stringify(r));
  }, [st?.status, st?.result]);

  const problems: Problem[] = useMemo(() => (st?.problems ?? []).map((p) => BY_ID.get(p)!), [st?.problems]);
  const problem = problems[cur];
  const key = problem ? `${problem.id}:${lang}` : '';
  const code = problem ? codes[key] ?? starter(problem, lang) : '';

  const submit = useCallback(async (kind: 'run' | 'submit') => {
    if (!problem || busy || !st || st.status !== 'live') return;
    setBusy(true);
    const tests = kind === 'run' ? problem.tests.slice(0, 2) : problem.tests;
    const res = await runCode(lang, problem, code, tests);
    setBusy(false);
    setOut((o) => ({ ...o, [cur]: { ...res, kind } }));
    const ok = !res.error && res.results.length > 0 && res.results.every((r) => r.pass);
    if (kind === 'submit' && ok) {
      ws.current?.send(JSON.stringify({ type: 'solve', idx: cur }));
      const next = st.me.solves.findIndex((t, i) => t === null && i !== cur);
      if (next >= 0) setTimeout(() => setCur(next), 700);
    }
  }, [problem, busy, st, lang, code, cur]);

  if (!st) {
    return <main className="center"><div className="spinner" /><p className="muted">{lost ? 'Reconnecting…' : 'Joining…'}</p></main>;
  }

  const serverNow = now + offset;
  const countdown = st.startAt - serverNow;
  const left = st.status === 'done' ? 0 : Math.min(MATCH_MS, st.endsAt - serverNow);
  const myCount = st.me.solves.filter((x) => x !== null).length;
  const result = out[cur];
  const solvedHere = st.me.solves[cur] !== null;

  return (
    <main className="match">
      <div className="bar">
        <div className="side">
          <span className="flag">{flag(st.me.country)}</span>
          <span className="who">You</span>
          <Dots solves={st.me.solves} />
        </div>
        <div className={'timer' + (left < 30_000 && st.status === 'live' ? ' low' : '')}>{clock(left)}</div>
        <div className="side right">
          <Dots solves={opp.solves} />
          <span className="who">{oppLabel(initialOpp)}{opp.away && st.status === 'live' ? ' · away' : ''}</span>
          <span className="flag">{oppFlag(initialOpp)}</span>
        </div>
      </div>

      <div className="work">
        <section className="problem">
          <div className="tabs">
            {problems.map((p, i) => (
              <button key={p.id} className={(i === cur ? 'on ' : '') + (st.me.solves[i] !== null ? 'done' : '')} onClick={() => setCur(i)}>
                {st.me.solves[i] !== null ? '✓ ' : ''}{i + 1}. {p.title}
              </button>
            ))}
          </div>
          {problem && (
            <div className="statement">
              <p>{problem.prompt}</p>
              <div className="examples">
                {problem.tests.slice(0, 2).map((t, i) => (
                  <code key={i}>{call(problem, t[0], lang)} → {fmt(t[1], lang)}</code>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="code">
          <div className="codebar">
            <LangPicker lang={lang} setLang={setLang} />
          </div>
          {problem && (
            <Editor
              docKey={key}
              value={code}
              lang={lang}
              onChange={(v) => setCodes((c) => ({ ...c, [key]: v }))}
              onSubmit={() => submit('submit')}
            />
          )}
          <div className="actions">
            <button className="ghost" disabled={busy || solvedHere || st.status !== 'live'} onClick={() => submit('run')}>Run examples</button>
            <button className="primary" disabled={busy || solvedHere || st.status !== 'live'} onClick={() => submit('submit')}>
              {busy ? 'Running…' : solvedHere ? 'Solved' : 'Submit'}
            </button>
          </div>
          <Output res={result} problem={problem} lang={lang} solved={solvedHere} />
        </section>
      </div>

      {toast && st.status === 'live' && <div className="toast">{toast}</div>}
      {lost && st.status === 'live' && <div className="toast warn">Reconnecting…</div>}

      {st.status === 'live' && countdown > 0 && (
        <div className="overlay"><div className="count">{Math.ceil(countdown / 1000)}</div></div>
      )}

      {st.status === 'done' && (
        <Result st={st} opp={initialOpp} myCount={myCount} oppCount={oppSolved} onAgain={onAgain} onHome={onHome} />
      )}
    </main>
  );
}

function Output({ res, problem, lang, solved }: { res?: RunResult & { kind: 'run' | 'submit' }; problem?: Problem; lang: Lang; solved: boolean }) {
  if (solved) return <div className="output pass">Solved.</div>;
  if (!res || !problem) return <div className="output muted">Run the examples, or Submit to check every test. Ctrl/⌘ + Enter submits.</div>;
  const fails = res.results.filter((r) => !r.pass);
  const passed = res.results.length - fails.length;
  return (
    <div className={'output ' + (!res.error && !fails.length ? 'pass' : 'fail')}>
      {res.error ? (
        <pre>{res.error}</pre>
      ) : !fails.length ? (
        <p>{res.kind === 'run' ? `Examples pass. Now Submit.` : 'All tests pass.'}</p>
      ) : (
        <>
          <p>{passed} of {res.results.length} tests pass</p>
          {fails.slice(0, 1).map((r, i) => (
            <div key={i} className="case">
              <div><span className="muted">Input</span> <code>{call(problem, r.args, lang)}</code></div>
              <div><span className="muted">Expected</span> <code>{fmt(r.expected, lang)}</code></div>
              <div>
                <span className="muted">Got</span>{' '}
                <code>{r.error ? r.error : r.none ? (lang === 'py' ? 'None (did you forget to return?)' : 'undefined (did you forget to return?)') : fmt(r.got, lang)}</code>
              </div>
            </div>
          ))}
        </>
      )}
      {res.logs.length > 0 && <pre className="logs">{res.logs.slice(0, 20).join('\n')}</pre>}
    </div>
  );
}

function Result({ st, opp, myCount, oppCount, onAgain, onHome }: {
  st: MatchState; opp: { kind: Kind; country: string }; myCount: number; oppCount: number; onAgain: () => void; onHome: () => void;
}) {
  const r = st.result!;
  const title = r === 'win' ? 'You won' : r === 'loss' ? 'You lost' : r === 'draw' ? 'Draw' : 'Done';
  const points = myCount + (r === 'win' ? 2 : 0);
  const note =
    st.reason === 'left' && r === 'win' ? 'The stranger left.' :
    st.reason === 'left' && r === 'loss' ? 'You left the match.' :
    r === 'solo' ? 'Nobody else was online. Your run will be the next player’s opponent.' : '';
  const share = async () => {
    const where = `${flag(opp.country)} ${countryName(opp.country)}`;
    const text =
      opp.kind === 'bot' ? `I ${r === 'win' ? 'beat' : r === 'loss' ? 'lost to' : 'tied'} the Code Cup bot ${myCount}–${oppCount}.` :
      r === 'win' ? `I beat a stranger from ${where} ${myCount}–${oppCount} at coding.` :
      r === 'loss' ? `A stranger from ${where} beat me ${oppCount}–${myCount} at coding.` :
      `I solved ${myCount} of 3 for ${flag(st.me.country)} ${countryName(st.me.country)}.`;
    const data = { text: `${text} Play for your country:`, url: location.origin };
    if (navigator.share) await navigator.share(data).catch(() => {});
    else await navigator.clipboard.writeText(`${data.text} ${data.url}`);
  };
  return (
    <div className="overlay">
      <div className="card">
        <h2>{title}</h2>
        {r !== 'solo' && (
          <div className="score">
            <span>{flag(st.me.country)} {myCount}</span>
            <span className="muted">–</span>
            <span>{oppCount} {oppFlag(opp)}</span>
          </div>
        )}
        {r === 'solo' && <div className="score"><span>{myCount} of 3</span></div>}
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
