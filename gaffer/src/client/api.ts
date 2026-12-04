import type { CommentResponse, InitResponse, PublishRequest, PublishResponse, SolveRequest, SolveResponse } from '../shared/api';
import { dailyPuzzle, dayNumber, STARS, weekdayOf, WEEKDAYS } from '../shared/daily';
import { simulate } from '../shared/engine';

/** Local preview (outside Reddit) uses a mock so the UI can be developed and screenshotted. */
let offline = false;

const mockInit = (): InitResponse => {
  const n = Number(new URLSearchParams(location.search).get('day') ?? dayNumber());
  const wd = weekdayOf(n);
  return {
    type: 'init',
    postId: 't3_local',
    kind: 'daily',
    number: n,
    weekday: WEEKDAYS[wd] ?? '',
    stars: STARS[wd] ?? 3,
    title: `Gaffer #${n}`,
    author: null,
    puzzle: dailyPuzzle(n),
    username: 'preview_user',
    stats: { plays: 1284, solves: 1032, medianMs: 71_000, fastest: { rank: 1, user: 'keylight_kate', timeMs: 19_000 } },
    me: { solved: false, timeMs: null, rank: null, beat: null },
    streak: { current: 4, best: 9 },
    leaderboard: [
      { rank: 1, user: 'keylight_kate', timeMs: 19_000 },
      { rank: 2, user: 'bestboy_bo', timeMs: 23_000 },
      { rank: 3, user: 'dolly_grip_dan', timeMs: 27_000 },
      { rank: 4, user: 'fresnel_fan', timeMs: 31_000 },
      { rank: 5, user: 'c_stand_sam', timeMs: 34_000 },
    ],
    todayPostUrl: null,
  };
};

export const getInit = async (): Promise<InitResponse> => {
  try {
    const res = await fetch('/api/init');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as InitResponse;
    if (data.type !== 'init') throw new Error('bad');
    return data;
  } catch (e) {
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      offline = true;
      return mockInit();
    }
    throw e;
  }
};

const post = async <T,>(path: string, body: unknown): Promise<T> => {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
  const data = (await res.json()) as T & { status?: string; message?: string };
  if (!res.ok) throw new Error(data.message ?? `HTTP ${res.status}`);
  return data;
};

export const sendStart = async () => {
  if (offline) return;
  try {
    await post('/api/start', {});
  } catch {
    /* not critical */
  }
};

export const sendSolve = async (init: InitResponse, req: SolveRequest): Promise<SolveResponse> => {
  if (offline) {
    const me = { solved: true, timeMs: req.timeMs, rank: 212, beat: 79 };
    const lit = simulate(init.puzzle, req.placed).actors.length;
    return {
      type: 'solve',
      ok: true,
      firstSolve: true,
      me,
      stats: { ...init.stats, solves: init.stats.solves + 1 },
      streak: { current: init.streak.current + 1, best: init.streak.best },
      leaderboard: init.leaderboard,
      shareText: `🎬 Lit Gaffer #${init.number} in 0:42: ${lit}/${lit} actors`,
      sameSetup: 64,
    };
  }
  return post<SolveResponse>('/api/solve', req);
};

export const sendComment = async (): Promise<CommentResponse> => {
  if (offline) return { type: 'comment', ok: true, message: 'Your time is in the comments!' };
  return post<CommentResponse>('/api/comment', {});
};

export const sendPublish = async (req: PublishRequest): Promise<PublishResponse> => {
  if (offline) return { type: 'publish', ok: true, message: 'Your set is live! (preview)' };
  return post<PublishResponse>('/api/publish', req);
};

export const isOffline = () => offline;
