import { useMemo, useState } from 'react';
import { navigateTo } from '@devvit/web/client';
import { simulate, type Dir, type Mirror, type Placement, type Puzzle } from '../shared/engine';
import { SET_NAMES } from '../shared/api';
import { Board } from './Board';
import { sendPublish } from './api';
import { Icon, useToast } from './ui';

type Tool = 'board' | 'actor' | 'flag' | 'r' | 'R' | 'b' | 'B' | 'erase';

const TOOLS: { id: Tool; label: string; icon: string }[] = [
  { id: 'board', label: 'Board', icon: 'board' },
  { id: 'actor', label: 'Actor', icon: 'actor' },
  { id: 'flag', label: 'Flag', icon: 'flag' },
  { id: 'erase', label: 'Erase', icon: 'erase' },
  { id: 'r', label: 'Red gel', icon: 'r' },
  { id: 'R', label: 'Red actor', icon: 'R' },
  { id: 'b', label: 'Blue gel', icon: 'b' },
  { id: 'B', label: 'Blue actor', icon: 'B' },
];

const CHAR: Record<Exclude<Tool, 'board' | 'erase'>, string> = { actor: 'A', flag: '#', r: 'r', R: 'R', b: 'b', B: 'B' };

const blank = (n: number) => Array.from({ length: n }, () => '.'.repeat(n));

export const Builder = ({ onExit }: { onExit: () => void }) => {
  const [size, setSize] = useState(7);
  const [rows, setRows] = useState<string[]>(() => blank(7));
  const [lamp, setLamp] = useState<{ x: number; y: number; dir: Dir }>({ x: 0, y: 3, dir: 1 });
  const [sol, setSol] = useState<Placement>({});
  const [tool, setTool] = useState<Tool>('actor');
  const [name, setName] = useState<string>(() => SET_NAMES[Math.floor(Math.random() * SET_NAMES.length)]!);
  const [busy, setBusy] = useState(false);
  const { toast, show } = useToast();

  const boards = Object.keys(sol).length;
  const puzzle: Puzzle = useMemo(() => ({ id: 'build', size, rows, lamp, boards: Math.max(1, boards) }), [size, rows, lamp, boards]);
  const beam = useMemo(() => simulate(puzzle, sol), [puzzle, sol]);

  const resize = (n: number) => {
    setSize(n);
    setRows(blank(n));
    setSol({});
    setLamp({ x: 0, y: Math.floor(n / 2), dir: 1 });
  };

  const onCell = (idx: number) => {
    const x = idx % size;
    const y = Math.floor(idx / size);
    const cur = rows[y]![x]!;
    if (tool === 'board') {
      if (cur !== '.') return show('Boards go on empty floor');
      const m = sol[idx];
      const next = { ...sol };
      if (!m) next[idx] = '/';
      else if (m === '/') next[idx] = '\\' as Mirror;
      else delete next[idx];
      setSol(next);
      return;
    }
    const ch = tool === 'erase' ? '.' : CHAR[tool];
    const put = cur === ch ? '.' : ch;
    const r = rows[y]!.split('');
    r[x] = put;
    const nextRows = rows.slice();
    nextRows[y] = r.join('');
    setRows(nextRows);
    if (put !== '.' && sol[idx]) {
      const next = { ...sol };
      delete next[idx];
      setSol(next);
    }
    if (tool === 'erase' && sol[idx]) {
      const next = { ...sol };
      delete next[idx];
      setSol(next);
    }
  };

  const onEdge = (ex: number, ey: number) => {
    if (ey === -1) setLamp({ x: ex, y: 0, dir: 2 });
    else if (ey === size) setLamp({ x: ex, y: size - 1, dir: 0 });
    else if (ex === -1) setLamp({ x: 0, y: ey, dir: 1 });
    else if (ex === size) setLamp({ x: size - 1, y: ey, dir: 3 });
  };

  const actors = beam.actors.length;
  const ready = beam.solved && boards >= 1 && actors >= 1;
  const hint = !actors
    ? 'Place actors, then add bounce boards that light them all.'
    : !boards
      ? 'Add the bounce boards that solve your set. Players get the same number.'
      : beam.solved
        ? `Lit! Players get ${boards} board${boards === 1 ? '' : 's'} and your boards are hidden.`
        : `${beam.lit.length}/${actors} actors lit. Keep adjusting.`;

  const publish = async () => {
    setBusy(true);
    try {
      const r = await sendPublish({ puzzle: { ...puzzle, boards }, solution: sol, name });
      show(r.message);
      if (r.ok && r.url) setTimeout(() => navigateTo(r.url!), 600);
    } catch (e) {
      show(e instanceof Error ? e.message : 'Could not publish');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app">
      <div className="topbar">
        <div className="brand">
          <span className="title">Set builder</span>
          <span className="sub">Tap the dashed edge to move the lamp</span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {[6, 7, 8].map((n) => (
            <button key={n} className="chip" style={{ cursor: 'pointer', borderColor: n === size ? 'var(--accent)' : undefined }} onClick={() => resize(n)}>
              {n}×{n}
            </button>
          ))}
        </div>
      </div>
      <div className="board-wrap">
        <Board puzzle={puzzle} placed={sol} beam={beam} onCell={onCell} onEdge={onEdge} />
      </div>
      <div className="muted" style={{ width: '100%', textAlign: 'center', minHeight: 18 }}>
        {hint}
      </div>
      <div className="tools">
        {TOOLS.map((t) => (
          <button key={t.id} className={`tool ${tool === t.id ? 'on' : ''}`} onClick={() => setTool(t.id)}>
            <Icon kind={t.icon} />
            {t.label}
          </button>
        ))}
        <select className="tool namesel" value={name} onChange={(e) => setName(e.target.value)} aria-label="Set name" style={{ gridColumn: 'span 2' }}>
          {SET_NAMES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <div className="actions">
        <button className="btn" onClick={onExit}>
          Back
        </button>
        <button className="btn primary" disabled={!ready || busy} onClick={publish}>
          {busy ? 'Publishing…' : 'Publish set'}
        </button>
      </div>
      {toast}
    </div>
  );
};
