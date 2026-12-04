// Generates the daily puzzle pools (one pool per weekday) into src/shared/puzzles.json.
// Run: node tools/gen-puzzles.ts
import { writeFileSync } from 'node:fs';
import { DX, DY, reflect, solve, simulate, type Dir, type Mirror, type Puzzle } from '../src/shared/engine.ts';

const mulberry32 = (a: number) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

type Spec = { size: number; mirrors: number; actors: number; gels: number; fixed: number; maxCount: number; walls: number };
const SPECS: Spec[] = [
  /* Sun */ { size: 8, mirrors: 6, actors: 5, gels: 2, fixed: 1, maxCount: 2, walls: 0.16 },
  /* Mon */ { size: 6, mirrors: 2, actors: 2, gels: 0, fixed: 0, maxCount: 4, walls: 0.14 },
  /* Tue */ { size: 6, mirrors: 3, actors: 3, gels: 0, fixed: 0, maxCount: 3, walls: 0.16 },
  /* Wed */ { size: 7, mirrors: 3, actors: 3, gels: 0, fixed: 0, maxCount: 2, walls: 0.16 },
  /* Thu */ { size: 7, mirrors: 4, actors: 3, gels: 1, fixed: 0, maxCount: 2, walls: 0.16 },
  /* Fri */ { size: 7, mirrors: 4, actors: 4, gels: 1, fixed: 0, maxCount: 2, walls: 0.18 },
  /* Sat */ { size: 8, mirrors: 5, actors: 4, gels: 2, fixed: 0, maxCount: 2, walls: 0.16 },
];

const attempt = (rng: () => number, s: Spec, id: string): Puzzle | null => {
  const n = s.size;
  const ri = (k: number) => Math.floor(rng() * k);
  const side = ri(4) as Dir; // travel direction
  let x: number, y: number;
  const d0 = side;
  if (d0 === 0) { x = ri(n); y = n - 1; }
  else if (d0 === 1) { x = 0; y = ri(n); }
  else if (d0 === 2) { x = ri(n); y = 0; }
  else { x = n - 1; y = ri(n); }
  const lamp = { x, y, dir: d0 };
  let d: Dir = d0;
  const visits = new Map<number, number>();
  const mirrors = new Map<number, Mirror>();
  const path: number[] = [];
  const segAfterMirror: number[][] = [[]];
  let guard = 0;
  while (guard++ < 200) {
    const len = 1 + ri(n - 1);
    let out = false;
    for (let k = 0; k < len; k++) {
      if (x < 0 || y < 0 || x >= n || y >= n) { out = true; break; }
      const idx = y * n + x;
      if (mirrors.has(idx)) return null;
      visits.set(idx, (visits.get(idx) ?? 0) + 1);
      path.push(idx);
      segAfterMirror[segAfterMirror.length - 1]!.push(idx);
      if (k < len - 1) { x += DX[d]; y += DY[d]; }
    }
    if (out) break;
    const idx = y * n + x;
    if (mirrors.size < s.mirrors && (visits.get(idx) ?? 0) === 1) {
      const m: Mirror = rng() < 0.5 ? '/' : '\\';
      mirrors.set(idx, m);
      segAfterMirror.push([]);
      d = reflect(m, d);
    }
    x += DX[d]; y += DY[d];
    if (mirrors.size === s.mirrors) {
      // walk straight to the exit
      while (x >= 0 && y >= 0 && x < n && y < n) {
        const i2 = y * n + x;
        if (mirrors.has(i2)) return null;
        visits.set(i2, (visits.get(i2) ?? 0) + 1);
        path.push(i2);
        segAfterMirror[segAfterMirror.length - 1]!.push(i2);
        x += DX[d]; y += DY[d];
      }
      break;
    }
  }
  if (mirrors.size !== s.mirrors) return null;
  const grid: string[] = Array(n * n).fill('.');
  // actors: one on the final segment, the rest spread over other segments
  const free = (i: number) => grid[i] === '.' && !mirrors.has(i);
  const segs = segAfterMirror.map((sg) => sg.filter((i) => !mirrors.has(i)));
  const last = segs[segs.length - 1]!.filter(free);
  if (!last.length) return null;
  const actorCells: number[] = [];
  const pick = (arr: number[]) => arr[ri(arr.length)]!;
  const a0 = pick(last);
  actorCells.push(a0);
  grid[a0] = 'A';
  const segOrder = segs.slice(1, -1).map((_, i) => i + 1).sort(() => rng() - 0.5);
  for (const si of segOrder) {
    if (actorCells.length >= s.actors) break;
    const c = segs[si]!.filter(free);
    if (!c.length) continue;
    const a = pick(c);
    actorCells.push(a);
    grid[a] = 'A';
  }
  while (actorCells.length < s.actors) {
    const c = path.filter(free);
    if (!c.length) return null;
    const a = pick(c);
    actorCells.push(a);
    grid[a] = 'A';
  }
  // gels: put a gel on the path before an actor, make that actor need the colour
  if (s.gels) {
    const order = path; // traversal order
    const pos = (i: number) => order.indexOf(i);
    const sortedActors = [...actorCells].sort((a, b) => pos(a) - pos(b));
    const colors = ['r', 'b'];
    let gelsPlaced = 0;
    let lastGelPos = -1;
    for (const a of sortedActors) {
      if (gelsPlaced >= s.gels) break;
      const ap = pos(a);
      const cands = order.slice(lastGelPos + 1, ap).filter((i) => free(i) && (visits.get(i) ?? 0) === 1);
      if (!cands.length) continue;
      const g = pick(cands);
      const col = colors[gelsPlaced % 2]!;
      grid[g] = col;
      grid[a] = col.toUpperCase();
      // later actors before the next gel must also match, so make them need this colour or stay white
      lastGelPos = pos(g);
      gelsPlaced++;
    }
    if (gelsPlaced < s.gels) return null;
  }
  // walls off the path
  const onPath = new Set(path);
  for (let i = 0; i < n * n; i++) if (!onPath.has(i) && grid[i] === '.' && rng() < s.walls) grid[i] = '#';
  // fixed mirrors
  const mirrorList = [...mirrors.entries()];
  for (let k = 0; k < s.fixed; k++) {
    const [i, m] = mirrorList[k]!;
    grid[i] = m;
  }
  const rows: string[] = [];
  for (let r = 0; r < n; r++) rows.push(grid.slice(r * n, r * n + n).join(''));
  const p: Puzzle = { id, size: n, rows, lamp, boards: s.mirrors - s.fixed };
  // check our own solution works
  const sol: Record<number, Mirror> = {};
  for (const [i, m] of mirrorList.slice(s.fixed)) sol[i] = m;
  if (!simulate(p, sol).solved) return null;
  // fewer boards must not work
  if (solve(p, p.boards - 1, 1).count > 0) return null;
  const r = solve(p, p.boards, s.maxCount + 1);
  if (r.count > s.maxCount) return null;
  return p;
};

const PER_DAY = Number(process.argv[2] ?? 60);
const pools: Puzzle[][] = [];
const t0 = Date.now();
for (let wd = 0; wd < 7; wd++) {
  const rng = mulberry32(20261205 + wd * 7919);
  const pool: Puzzle[] = [];
  let tries = 0;
  while (pool.length < PER_DAY && tries < 200000) {
    tries++;
    const p = attempt(rng, SPECS[wd]!, `${wd}-${pool.length}`);
    if (p) pool.push(p);
  }
  console.log(`weekday ${wd}: ${pool.length} puzzles in ${tries} tries (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  pools.push(pool);
}
writeFileSync(new URL('../src/shared/puzzles.json', import.meta.url), JSON.stringify(pools));
