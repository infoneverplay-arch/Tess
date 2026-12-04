// Core light-bouncing rules shared by client, server and the puzzle generator.

export type Dir = 0 | 1 | 2 | 3; // up, right, down, left
export const DX = [0, 1, 0, -1] as const;
export const DY = [-1, 0, 1, 0] as const;

export type Color = 'w' | 'r' | 'b';
export type Mirror = '/' | '\\';

/**
 * Cell codes:
 *  .  empty floor (bounce boards can go here)
 *  #  flag (blocks light)
 *  A  actor, any light works
 *  R  actor who needs red light, B  actor who needs blue light
 *  r  red gel, b  blue gel (light passes and takes the colour)
 *  /  \  fixed mirrors that are part of the set
 */
export type Puzzle = {
  id: string;
  size: number;
  rows: string[];
  /** First cell the light enters and its travel direction. The lamp sits just outside the grid. */
  lamp: { x: number; y: number; dir: Dir };
  /** Bounce boards the player may place. */
  boards: number;
  /** Optional name of the set. */
  name?: string;
};

export type Placement = Record<number, Mirror>;

export type BeamPoint = { x: number; y: number; color: Color };

export type BeamResult = {
  /** Points in grid units (cell centres are x+0.5). Consecutive pairs form segments. */
  points: BeamPoint[];
  lit: number[];
  actors: number[];
  solved: boolean;
};

export const reflect = (m: Mirror, d: Dir): Dir => {
  if (m === '/') return ([1, 0, 3, 2] as const)[d];
  return ([3, 2, 1, 0] as const)[d];
};

export const cellAt = (p: Puzzle, x: number, y: number): string => {
  const row = p.rows[y];
  return row ? (row[x] ?? '#') : '#';
};

export const isActor = (c: string) => c === 'A' || c === 'R' || c === 'B';
export const isGel = (c: string) => c === 'r' || c === 'b';

export const actorIndexes = (p: Puzzle): number[] => {
  const out: number[] = [];
  for (let y = 0; y < p.size; y++)
    for (let x = 0; x < p.size; x++) if (isActor(cellAt(p, x, y))) out.push(y * p.size + x);
  return out;
};

const accepts = (actor: string, color: Color) =>
  actor === 'A' || (actor === 'R' && color === 'r') || (actor === 'B' && color === 'b');

export const simulate = (p: Puzzle, placed: Placement): BeamResult => {
  const n = p.size;
  let { x, y } = p.lamp;
  let d: Dir = p.lamp.dir;
  let color: Color = 'w';
  // start just outside the grid, on the lamp side
  const points: BeamPoint[] = [{ x: x + 0.5 - DX[d] * 0.75, y: y + 0.5 - DY[d] * 0.75, color }];
  const lit = new Set<number>();
  const maxSteps = n * n * 8;
  for (let step = 0; step < maxSteps; step++) {
    if (x < 0 || y < 0 || x >= n || y >= n) {
      points.push({ x: x + 0.5 - DX[d] * 0.4, y: y + 0.5 - DY[d] * 0.4, color });
      break;
    }
    const idx = y * n + x;
    const c = cellAt(p, x, y);
    if (c === '#') {
      // stop at the flag's edge
      points.push({ x: x + 0.5 - DX[d] * 0.5, y: y + 0.5 - DY[d] * 0.5, color });
      break;
    }
    if (isActor(c) && accepts(c, color)) lit.add(idx);
    let m: Mirror | undefined;
    if (c === '/' || c === '\\') m = c;
    else if (c === '.' && placed[idx]) m = placed[idx];
    if (isGel(c)) {
      // colour changes in the middle of the gel
      points.push({ x: x + 0.5, y: y + 0.5, color });
      color = c === 'r' ? 'r' : 'b';
      points.push({ x: x + 0.5, y: y + 0.5, color });
    }
    if (m) {
      points.push({ x: x + 0.5, y: y + 0.5, color });
      d = reflect(m, d);
    }
    x += DX[d];
    y += DY[d];
  }
  const actors = actorIndexes(p);
  return {
    points,
    lit: [...lit],
    actors,
    solved: actors.length > 0 && actors.every((a) => lit.has(a)),
  };
};

export const countBoards = (placed: Placement) => Object.keys(placed).length;

/** Checks a submitted solution: boards only on empty floor and within budget. */
export const verify = (p: Puzzle, placed: Placement): boolean => {
  const n = p.size;
  let count = 0;
  for (const [k, v] of Object.entries(placed)) {
    const i = Number(k);
    if (!Number.isInteger(i) || i < 0 || i >= n * n) return false;
    if (v !== '/' && v !== '\\') return false;
    if (cellAt(p, i % n, Math.floor(i / n)) !== '.') return false;
    count++;
  }
  if (count > p.boards) return false;
  return simulate(p, placed).solved;
};

/** Validates the shape of a puzzle (used for player-built sets). */
export const validatePuzzle = (p: Puzzle): string | null => {
  if (!p || typeof p !== 'object') return 'Missing set';
  if (!Number.isInteger(p.size) || p.size < 5 || p.size > 8) return 'Bad size';
  if (!Array.isArray(p.rows) || p.rows.length !== p.size) return 'Bad rows';
  for (const r of p.rows) if (typeof r !== 'string' || r.length !== p.size || /[^.#ARBrb/\\]/.test(r)) return 'Bad row';
  const { x, y, dir } = p.lamp ?? ({} as Puzzle['lamp']);
  if (![0, 1, 2, 3].includes(dir)) return 'Bad lamp';
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= p.size || y >= p.size) return 'Bad lamp';
  // lamp must sit on the edge, facing inward
  const px = x - DX[dir];
  const py = y - DY[dir];
  if (px >= 0 && py >= 0 && px < p.size && py < p.size) return 'Lamp must be on the edge';
  if (!Number.isInteger(p.boards) || p.boards < 1 || p.boards > 8) return 'Bad board count';
  const actors = actorIndexes(p).length;
  if (actors < 1 || actors > 10) return 'Needs 1 to 10 actors';
  return null;
};

/** Counts solutions with at most `budget` boards (stops at `cap`). Used to rate difficulty. */
export const solve = (p: Puzzle, budget: number, cap = 50): { count: number; min: number; example?: Placement | undefined } => {
  const n = p.size;
  let count = 0;
  let min = Infinity;
  let example: Placement | undefined;
  const decided = new Map<number, Mirror | null>();
  let nodes = 0;

  const rec = (sx: number, sy: number, sd: Dir, used: number): void => {
    if (count >= cap || nodes > 400000) return;
    nodes++;
    let x = sx,
      y = sy,
      d = sd;
    for (let step = 0; step < n * n * 8; step++) {
      if (x < 0 || y < 0 || x >= n || y >= n) break;
      const c = cellAt(p, x, y);
      if (c === '#') break;
      const idx = y * n + x;
      if (c === '.' && !decided.has(idx)) {
        // branch: nothing, or one of two boards
        decided.set(idx, null);
        rec(x + DX[d], y + DY[d], d, used);
        if (used < budget) {
          for (const m of ['/', '\\'] as Mirror[]) {
            decided.set(idx, m);
            const nd = reflect(m, d);
            rec(x + DX[nd], y + DY[nd], nd, used + 1);
          }
        }
        decided.delete(idx);
        return;
      }
      let m: Mirror | null | undefined = null;
      if (c === '/' || c === '\\') m = c;
      else if (c === '.') m = decided.get(idx) ?? null;
      if (m) d = reflect(m, d);
      x += DX[d];
      y += DY[d];
    }
    const placed: Placement = {};
    for (const [k, v] of decided) if (v) placed[k] = v;
    if (simulate(p, placed).solved) {
      count++;
      if (used < min) {
        min = used;
        example = placed;
      }
    }
  };
  rec(p.lamp.x, p.lamp.y, p.lamp.dir, 0);
  return { count, min, example };
};
