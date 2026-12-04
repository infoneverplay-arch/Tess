import './index.css';

import { StrictMode, useEffect, useMemo, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';
import { simulate } from '../shared/engine';
import type { InitResponse } from '../shared/api';
import { Board } from './Board';
import { getInit } from './api';
import { Stars, fmt } from './ui';

export const Splash = () => {
  const [init, setInit] = useState<InitResponse | null>(null);
  useEffect(() => {
    getInit()
      .then(setInit)
      .catch(() => setInit(null));
  }, []);
  const beam = useMemo(() => (init ? simulate(init.puzzle, {}) : null), [init]);
  const open = (e: MouseEvent) => requestExpandedMode(e.nativeEvent, 'game');
  return (
    <div className="app" style={{ justifyContent: 'space-between', cursor: 'pointer' }} onClick={open}>
      <div className="topbar">
        <div className="brand">
          <span className="title">{init ? (init.kind === 'daily' ? init.title : 'Community set') : 'Gaffer'}</span>
          <span className="sub">
            {init?.kind === 'daily' ? (
              <>
                Daily light puzzle · {init.weekday} · <Stars n={init.stars} />
              </>
            ) : init ? (
              <>
                "{init.title}" by u/{init.author}
              </>
            ) : (
              'Daily light puzzle'
            )}
          </span>
        </div>
        {init && init.streak.current > 0 && <span className="chip">🔥 {init.streak.current}</span>}
      </div>
      <div className="board-wrap">{init && <Board puzzle={init.puzzle} placed={{}} beam={beam} dim />}</div>
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="muted" style={{ textAlign: 'center' }}>
          {init
            ? init.me.solved
              ? `✓ You lit this set in ${fmt(init.me.timeMs)}${init.me.rank ? ` · #${init.me.rank}` : ''}`
              : init.stats.solves > 0
                ? `${init.stats.solves} gaffer${init.stats.solves === 1 ? '' : 's'} lit this set · median ${fmt(init.stats.medianMs)}`
                : `Light all ${beam?.actors.length ?? ''} actors with ${init.puzzle.boards} bounce boards`
            : 'Bounce the light onto every actor'}
        </div>
        <button className="btn primary" style={{ width: '100%' }} onClick={open}>
          {init?.me.solved ? 'See results' : 'Light the set'}
        </button>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
