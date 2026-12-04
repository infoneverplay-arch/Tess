import './index.css';

import { StrictMode, useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { navigateTo, showShareSheet } from '@devvit/web/client';
import { simulate, type Mirror, type Placement } from '../shared/engine';
import type { InitResponse, LeaderRow, SolveResponse } from '../shared/api';
import { Board } from './Board';
import { Builder } from './Builder';
import { getInit, sendComment, sendSolve, sendStart } from './api';
import { sfx } from './sfx';
import { Clapper, Icon, Stars, fmt, storage, untilNextDaily, useToast } from './ui';

const HowTo = ({ onClose, boards }: { onClose: () => void; boards: number }) => (
  <div className="overlay" onClick={onClose}>
    <div className="card" onClick={(e) => e.stopPropagation()}>
      <h2>You're the gaffer</h2>
      <p>The lamp is hot and the actors are on their marks. Bounce the light so it hits every actor on set.</p>
      <div className="how">
        <Icon kind="board" />
        <p>
          <b>Tap a square</b> to place a bounce board. Tap again to flip it, a third time to remove it. You get {boards} today.
        </p>
        <Icon kind="actor" />
        <p>
          <b>Light every actor.</b> The light passes through actors, so one beam can hit several.
        </p>
        <Icon kind="flag" />
        <p>
          <b>Flags block light.</b> Fixed mirrors are part of the set and can't move.
        </p>
        <Icon kind="r" />
        <p>
          <b>Gels color the beam.</b> An actor with a red or blue ring needs that color.
        </p>
      </div>
      <button className="btn primary" style={{ width: '100%' }} onClick={onClose}>
        Roll camera
      </button>
    </div>
  </div>
);

const Leaderboard = ({ rows, me, onClose }: { rows: LeaderRow[]; me: string | null; onClose: () => void }) => (
  <div className="overlay" onClick={onClose}>
    <div className="card" onClick={(e) => e.stopPropagation()}>
      <h2>Call sheet</h2>
      <p className="muted">Fastest gaffers on this set</p>
      {rows.length === 0 ? (
        <p>Nobody has lit this set yet. Be first.</p>
      ) : (
        <ol className="lb">
          {rows.map((r) => (
            <li key={r.user} className={r.user === me ? 'me' : undefined}>
              <span className="r">{r.rank}</span>
              <span>u/{r.user}</span>
              <b>{fmt(r.timeMs)}</b>
            </li>
          ))}
        </ol>
      )}
      <button className="btn" style={{ width: '100%' }} onClick={onClose}>
        Close
      </button>
    </div>
  </div>
);

const Wrap = ({
  init,
  result,
  onLeaderboard,
  onBuild,
  onReplay,
  onToast,
}: {
  init: InitResponse;
  result: SolveResponse | null;
  onLeaderboard: () => void;
  onBuild: () => void;
  onReplay: () => void;
  onToast: (m: string) => void;
}) => {
  const me = result?.me ?? init.me;
  const stats = result?.stats ?? init.stats;
  const streak = result?.streak ?? init.streak;
  const [posting, setPosting] = useState(false);
  const share = result?.shareText ?? `🎬 I lit ${init.title} in ${fmt(me.timeMs)}`;
  const comment = async () => {
    setPosting(true);
    try {
      const r = await sendComment();
      onToast(r.message);
    } catch {
      onToast('Could not post. Try Share instead.');
    } finally {
      setPosting(false);
    }
  };
  return (
    <div className="overlay">
      <div className="card" style={{ textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Clapper />
        </div>
        <h2>That's a wrap!</h2>
        <div className="muted">{init.kind === 'daily' ? `${init.title} · ${init.weekday}` : `"${init.title}" by u/${init.author}`}</div>
        <div className="bigtime">{fmt(me.timeMs)}</div>
        {me.beat !== null && stats.solves > 1 && <div className="muted">Faster than {me.beat}% of gaffers</div>}
        {result?.sameSetup != null && stats.solves > 2 && (
          <div className="muted" style={{ marginTop: 4 }}>
            {result.sameSetup <= 10
              ? `Original lighting! Only ${result.sameSetup}% of gaffers used your setup.`
              : `${result.sameSetup}% of gaffers lit it the same way you did.`}
          </div>
        )}
        <div className="statrow">
          <div className="stat">
            <b>{me.rank ? `#${me.rank}` : '–'}</b>
            <span>Rank</span>
          </div>
          <div className="stat">
            <b>{stats.solves}</b>
            <span>Solved</span>
          </div>
          <div className="stat">
            <b>{init.kind === 'daily' ? `${streak.current}🔥` : fmt(stats.medianMs)}</b>
            <span>{init.kind === 'daily' ? 'Streak' : 'Median'}</span>
          </div>
        </div>
        <div className="row">
          <button className="btn primary" onClick={comment} disabled={posting}>
            {posting ? 'Posting…' : 'Post my time'}
          </button>
          <button className="btn" onClick={() => void showShareSheet({ text: share, title: 'Gaffer' })}>
            Share
          </button>
        </div>
        <div className="row">
          <button className="btn" onClick={onLeaderboard}>
            Call sheet
          </button>
          <button className="btn" onClick={onBuild}>
            Build a set
          </button>
        </div>
        <div className="row">
          {init.todayPostUrl ? (
            <button className="btn ghost" onClick={() => navigateTo(init.todayPostUrl!)}>
              Play today's set →
            </button>
          ) : (
            <button className="btn ghost" onClick={onReplay}>
              {init.kind === 'daily' ? `Next set in ${untilNextDaily()} · replay` : 'Replay'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const Game = ({ init, onBuild }: { init: InitResponse; onBuild: () => void }) => {
  const { puzzle } = init;
  const [placed, setPlaced] = useState<Placement>({});
  const [last, setLast] = useState<number | null>(null);
  const [how, setHow] = useState(() => !storage.get('gaffer-how') && !init.me.solved);
  const [startAt, setStartAt] = useState<number | null>(() => (!init.me.solved && storage.get('gaffer-how') ? Date.now() : null));
  const [now, setNow] = useState(() => Date.now());
  const [won, setWon] = useState<null | 'show' | 'hidden'>(init.me.solved ? 'show' : null);
  const [result, setResult] = useState<SolveResponse | null>(null);
  const [finalMs, setFinalMs] = useState<number | null>(null);
  const [flash, setFlash] = useState(false);
  const [muted, setMuted] = useState(() => sfx.isMuted());
  const [lb, setLb] = useState(false);
  const [shake, setShake] = useState(false);
  const [taps, setTaps] = useState(0);
  const { toast, show } = useToast();

  const beam = useMemo(() => simulate(puzzle, placed), [puzzle, placed]);
  const used = Object.keys(placed).length;

  useEffect(() => {
    if (startAt !== null) void sendStart();
  }, [startAt]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const finish = useCallback(
    async (p: Placement) => {
      const t = Date.now() - (startAt ?? Date.now());
      setFinalMs(t);
      setTimeout(() => setWon('show'), 650);
      if (init.me.solved) return;
      try {
        const r = await sendSolve(init, { placed: p, timeMs: t, taps });
        setResult(r);
      } catch (e) {
        show(e instanceof Error ? e.message : 'Could not save your time');
      }
    },
    [init, startAt, taps, show]
  );

  const onCell = useCallback(
    (idx: number) => {
      if (won) return;
      const x = idx % puzzle.size;
      const y = Math.floor(idx / puzzle.size);
      const c = puzzle.rows[y]?.[x];
      if (c !== '.') return;
      const cur = placed[idx];
      const next: Placement = { ...placed };
      if (!cur) {
        if (used >= puzzle.boards) {
          setShake(true);
          setTimeout(() => setShake(false), 400);
          show('Out of bounce boards. Tap one to move it.');
          sfx.deny();
          return;
        }
        next[idx] = '/';
      } else if (cur === '/') next[idx] = '\\' as Mirror;
      else delete next[idx];
      setTaps((t) => t + 1);
      setLast(idx);
      setPlaced(next);
      sfx.place();
      const before = simulate(puzzle, placed).lit.length;
      const after = simulate(puzzle, next);
      if (after.solved) {
        setFlash(true);
        sfx.wrap();
        void finish(next);
      } else if (after.lit.length > before) sfx.lit(after.lit.length);
    },
    [won, puzzle, placed, used, show, finish]
  );

  const elapsed = finalMs ?? (startAt ? now - startAt : 0);
  const litCount = beam.lit.length;

  return (
    <div className="app">
      <div className="topbar">
        <div className="brand">
          <span className="title">{init.kind === 'daily' ? init.title : 'Community set'}</span>
          <span className="sub">
            {init.kind === 'daily' ? (
              <>
                {init.weekday} · <Stars n={init.stars} />
              </>
            ) : (
              <>
                "{init.title}" by u/{init.author}
              </>
            )}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span className="chip">⏱ {won && init.me.solved ? fmt(init.me.timeMs) : fmt(elapsed)}</span>
          <button className="iconbtn" aria-label={muted ? 'Unmute' : 'Mute'} onClick={() => setMuted(sfx.toggle())}>
            {muted ? '🔇' : '🔊'}
          </button>
          <button className="iconbtn" aria-label="How to play" onClick={() => setHow(true)}>
            ?
          </button>
        </div>
      </div>

      <div className={`board-wrap ${flash ? 'flash' : ''}`}>
        <Board puzzle={puzzle} placed={placed} beam={beam} onCell={onCell} lastPlaced={last} />
      </div>

      <div className="status">
        <div className={`boards-left ${shake ? 'shake' : ''}`} aria-label={`${puzzle.boards - used} bounce boards left`}>
          {Array.from({ length: puzzle.boards }, (_, i) => (
            <span key={i} className={`slot ${i < puzzle.boards - used ? 'free' : 'used'}`} />
          ))}
          <span style={{ marginLeft: 6 }}>
            {puzzle.boards - used} board{puzzle.boards - used === 1 ? '' : 's'} left
          </span>
        </div>
        <div className="lit-dots" aria-label={`${litCount} of ${beam.actors.length} actors lit`}>
          {beam.actors.map((a) => (
            <span key={a} className={`dot ${beam.lit.includes(a) ? 'on' : ''}`} />
          ))}
          <span style={{ marginLeft: 4 }}>
            {litCount}/{beam.actors.length} lit
          </span>
        </div>
      </div>

      <div className="actions">
        <button
          className="btn"
          onClick={() => {
            setPlaced({});
            setLast(null);
          }}
          disabled={used === 0 || !!won}
        >
          Strike set
        </button>
        <button className="btn" onClick={() => setLb(true)}>
          Call sheet
        </button>
        <button className="btn" onClick={onBuild}>
          Build a set
        </button>
      </div>

      {how && (
        <HowTo
          boards={puzzle.boards}
          onClose={() => {
            storage.set('gaffer-how', '1');
            setHow(false);
            if (startAt === null && !won) setStartAt(Date.now());
          }}
        />
      )}
      {won === 'show' && !lb && (
        <Wrap
          init={init}
          result={result}
          onToast={show}
          onLeaderboard={() => setLb(true)}
          onBuild={onBuild}
          onReplay={() => {
            setWon(null);
            setFlash(false);
            setPlaced({});
            setFinalMs(null);
            setStartAt(Date.now());
          }}
        />
      )}
      {lb && <Leaderboard rows={result?.leaderboard ?? init.leaderboard} me={init.username} onClose={() => setLb(false)} />}
      {toast}
    </div>
  );
};

export const App = () => {
  const [init, setInit] = useState<InitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'play' | 'build'>(new URLSearchParams(location.search).get('build') ? 'build' : 'play');
  useEffect(() => {
    getInit()
      .then(setInit)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load'));
  }, []);
  if (error)
    return (
      <div className="app" style={{ justifyContent: 'center' }}>
        <p>The lights tripped a breaker. Pull down to refresh.</p>
      </div>
    );
  if (!init)
    return (
      <div className="app" style={{ justifyContent: 'center' }}>
        <p className="muted">Warming up the lamps…</p>
      </div>
    );
  if (mode === 'build') return <Builder onExit={() => setMode('play')} />;
  return <Game init={init} onBuild={() => setMode('build')} />;
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
