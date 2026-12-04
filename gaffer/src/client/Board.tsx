import { memo } from 'react';
import { DX, DY, cellAt, type BeamResult, type Color, type Placement, type Puzzle } from '../shared/engine';

const BEAM: Record<Color, string> = { w: '#ffdf9a', r: '#ff5d6c', b: '#59a8ff' };

type Props = {
  puzzle: Puzzle;
  placed: Placement;
  beam: BeamResult | null;
  onCell?: (idx: number) => void;
  /** Builder: taps on the ring of cells just outside the grid. */
  onEdge?: (x: number, y: number) => void;
  lastPlaced?: number | null;
  dim?: boolean;
  className?: string;
};

const Actor = ({ x, y, kind, lit }: { x: number; y: number; kind: string; lit: boolean }) => {
  const need = kind === 'R' ? '#ff5d6c' : kind === 'B' ? '#59a8ff' : null;
  const glow = kind === 'R' ? '#ff8a95' : kind === 'B' ? '#8cc4ff' : '#ffd27a';
  const body = lit ? glow : '#4a5266';
  const cx = x + 0.5;
  const cy = y + 0.5;
  return (
    <g>
      {/* tape mark on the floor */}
      <path
        d={`M${cx - 0.16} ${cy + 0.36} L${cx + 0.16} ${cy + 0.36} M${cx} ${cy + 0.28} L${cx} ${cy + 0.42}`}
        stroke={need ?? '#c9b27a'}
        strokeWidth={0.045}
        strokeLinecap="round"
        opacity={0.9}
      />
      {lit && <circle cx={cx} cy={cy} r={0.46} fill={glow} opacity={0.18} filter="url(#soft)" />}
      <circle cx={cx} cy={cy - 0.13} r={0.13} fill={body} />
      <path
        d={`M${cx - 0.24} ${cy + 0.27} Q${cx - 0.23} ${cy + 0.02} ${cx} ${cy + 0.02} Q${cx + 0.23} ${cy + 0.02} ${cx + 0.24} ${cy + 0.27} Z`}
        fill={body}
      />
      {need && <circle cx={cx} cy={cy} r={0.4} fill="none" stroke={need} strokeWidth={0.04} strokeDasharray="0.09 0.06" opacity={lit ? 1 : 0.75} />}
    </g>
  );
};

const Lamp = ({ x, y, dir }: { x: number; y: number; dir: number }) => {
  // lamp sits one cell outside, facing in
  const lx = x + 0.5 - DX[dir as 0] * 0.95;
  const ly = y + 0.5 - DY[dir as 0] * 0.95;
  const angle = [-90, 0, 90, 180][dir] ?? 0;
  return (
    <g transform={`translate(${lx} ${ly}) rotate(${angle}) scale(1.25)`} pointerEvents="none">
      <path d="M0.05 -0.05 L0.55 -0.32 L0.55 0.32 L0.05 0.05 Z" fill="#ffdf9a" opacity={0.16} />
      <rect x={-0.34} y={-0.2} width={0.4} height={0.4} rx={0.06} fill="#2b3142" stroke="#59627a" strokeWidth={0.03} />
      <rect x={-0.4} y={-0.12} width={0.06} height={0.24} rx={0.02} fill="#59627a" />
      <circle cx={0.06} cy={0} r={0.15} fill="#ffe9b8" className="beam-glow" />
      <circle cx={0.06} cy={0} r={0.08} fill="#fffaf0" />
    </g>
  );
};

const BoardPiece = ({ x, y, m, fixed, pop }: { x: number; y: number; m: '/' | '\\'; fixed?: boolean; pop?: boolean }) => {
  const cx = x + 0.5;
  const cy = y + 0.5;
  const a = 0.34;
  const [x1, y1, x2, y2] = m === '/' ? [cx - a, cy + a, cx + a, cy - a] : [cx - a, cy - a, cx + a, cy + a];
  return (
    <g className={pop ? 'board-pop' : undefined}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#000" strokeOpacity={0.5} strokeWidth={0.2} strokeLinecap="round" transform="translate(0.03 0.05)" />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={fixed ? 'url(#steel)' : 'url(#silver)'} strokeWidth={0.15} strokeLinecap="round" />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeOpacity={fixed ? 0.15 : 0.6} strokeWidth={0.03} strokeLinecap="round" />
      {fixed && <circle cx={cx} cy={cy} r={0.06} fill="#11141c" stroke="#8a93a8" strokeWidth={0.02} />}
    </g>
  );
};

const segments = (beam: BeamResult) => {
  const segs: { x1: number; y1: number; x2: number; y2: number; color: Color }[] = [];
  for (let i = 0; i < beam.points.length - 1; i++) {
    const a = beam.points[i]!;
    const b = beam.points[i + 1]!;
    if (a.x === b.x && a.y === b.y) continue;
    segs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, color: a.color === b.color ? a.color : b.color });
  }
  return segs;
};

export const Board = memo(function Board({ puzzle, placed, beam, onCell, onEdge, lastPlaced, dim, className }: Props) {
  const n = puzzle.size;
  const lit = new Set(beam?.lit ?? []);
  const cells = [];
  const pieces = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const c = cellAt(puzzle, x, y);
      const idx = y * n + x;
      cells.push(
        <rect
          key={`t${idx}`}
          x={x + 0.04}
          y={y + 0.04}
          width={0.92}
          height={0.92}
          rx={0.12}
          fill={c === '#' ? '#07080c' : (x + y) % 2 ? '#161a24' : '#191d28'}
          stroke={c === '#' ? '#262b3a' : '#202536'}
          strokeWidth={0.02}
        />
      );
      if (c === '#') {
        pieces.push(
          <g key={`f${idx}`}>
            <rect x={x + 0.1} y={y + 0.1} width={0.8} height={0.8} rx={0.06} fill="#040507" stroke="#30364a" strokeWidth={0.035} />
            <path
              d={`M${x + 0.22} ${y + 0.9} L${x + 0.9} ${y + 0.22} M${x + 0.1} ${y + 0.66} L${x + 0.66} ${y + 0.1} M${x + 0.46} ${y + 0.9} L${x + 0.9} ${y + 0.46}`}
              stroke="#1a1e2a"
              strokeWidth={0.05}
            />
            <circle cx={x + 0.2} cy={y + 0.2} r={0.05} fill="#59627a" />
          </g>
        );
      } else if (c === 'r' || c === 'b') {
        const col = c === 'r' ? '#ff5d6c' : '#59a8ff';
        pieces.push(
          <g key={`g${idx}`}>
            <rect x={x + 0.2} y={y + 0.2} width={0.6} height={0.6} rx={0.06} fill={col} fillOpacity={0.28} stroke={col} strokeWidth={0.05} />
            <path d={`M${x + 0.3} ${y + 0.36} L${x + 0.5} ${y + 0.28}`} stroke="#fff" strokeOpacity={0.5} strokeWidth={0.03} strokeLinecap="round" />
          </g>
        );
      } else if (c === 'A' || c === 'R' || c === 'B') {
        pieces.push(<Actor key={`a${idx}`} x={x} y={y} kind={c} lit={lit.has(idx)} />);
      } else if (c === '/' || c === '\\') {
        pieces.push(<BoardPiece key={`m${idx}`} x={x} y={y} m={c} fixed />);
      }
      const m = placed[idx];
      if (m && c === '.') pieces.push(<BoardPiece key={`p${idx}-${m}`} x={x} y={y} m={m} pop={lastPlaced === idx} />);
    }
  }
  const segs = beam ? segments(beam) : [];
  const edges = [];
  if (onEdge) {
    for (let i = 0; i < n; i++) {
      for (const [ex, ey] of [
        [i, -1],
        [i, n],
        [-1, i],
        [n, i],
      ] as const) {
        edges.push(
          <rect
            key={`e${ex},${ey}`}
            x={ex + 0.1}
            y={ey + 0.1}
            width={0.8}
            height={0.8}
            rx={0.2}
            fill="#ffffff"
            fillOpacity={0.03}
            stroke="#2a3145"
            strokeDasharray="0.08 0.08"
            strokeWidth={0.02}
            className="edge-hit"
            onClick={() => onEdge(ex, ey)}
          />
        );
      }
    }
  }
  return (
    <svg className={className ?? 'board'} viewBox={`-1.05 -1.05 ${n + 2.1} ${n + 2.1}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Lighting puzzle board">
      <defs>
        <linearGradient id="silver" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#d7dbe4" />
          <stop offset="1" stopColor="#9aa2b4" />
        </linearGradient>
        <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8f97a8" />
          <stop offset="1" stopColor="#4d5466" />
        </linearGradient>
        <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="0.09" />
        </filter>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="0.12" />
        </filter>
      </defs>
      <rect x={-0.1} y={-0.1} width={n + 0.2} height={n + 0.2} rx={0.25} fill="#0e1118" stroke="#252b3b" strokeWidth={0.03} />
      {edges}
      {cells}
      <g opacity={dim ? 0.55 : 1}>
        {segs.map((s, i) => (
          <line key={`gw${i}`} {...s} stroke={BEAM[s.color]} strokeWidth={0.34} strokeLinecap="round" opacity={0.28} filter="url(#glow)" className="beam-glow" />
        ))}
        {segs.map((s, i) => (
          <line key={`md${i}`} {...s} stroke={BEAM[s.color]} strokeWidth={0.11} strokeLinecap="round" opacity={0.75} />
        ))}
        {segs.map((s, i) => (
          <line key={`cr${i}`} {...s} stroke="#fffaf0" strokeWidth={0.035} strokeLinecap="round" opacity={0.9} strokeDasharray="0.25 0.75" pathLength={undefined} className="beam-flow" />
        ))}
      </g>
      {pieces}
      <Lamp x={puzzle.lamp.x} y={puzzle.lamp.y} dir={puzzle.lamp.dir} />
      {onCell &&
        Array.from({ length: n * n }, (_, idx) => (
          <rect
            key={`h${idx}`}
            x={idx % n}
            y={Math.floor(idx / n)}
            width={1}
            height={1}
            fill="transparent"
            className="cell-hit"
            onClick={() => onCell(idx)}
          />
        ))}
    </svg>
  );
});
