import { context, reddit, redis } from '@devvit/web/server';
import type { Puzzle } from '../../shared/engine';
import { dailyPuzzle, dayNumber, STARS, weekdayOf, WEEKDAYS } from '../../shared/daily';
import type { LeaderRow, MyResult, PostKind, Stats, Streak } from '../../shared/api';

export type PostMeta = { kind: PostKind; number: number; setId?: string };

export type StoredSet = { puzzle: Puzzle; author: string; name: string; number: number; createdAt: number };

export const fmtTime = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
};

export const readMeta = (): PostMeta => {
  const d = context.postData as Partial<PostMeta> | undefined;
  if (d && (d.kind === 'daily' || d.kind === 'set') && typeof d.number === 'number') {
    return { kind: d.kind, number: d.number, ...(d.setId ? { setId: String(d.setId) } : {}) };
  }
  // posts made without data fall back to today's daily
  return { kind: 'daily', number: dayNumber() };
};

export const loadPuzzle = async (meta: PostMeta): Promise<{ puzzle: Puzzle; title: string; author: string | null; stars: number; weekday: string }> => {
  if (meta.kind === 'set' && meta.setId) {
    const raw = await redis.get(`set:${meta.setId}`);
    if (raw) {
      const s = JSON.parse(raw) as StoredSet;
      return { puzzle: { ...s.puzzle, id: `s${meta.setId}` }, title: s.name, author: s.author, stars: 0, weekday: '' };
    }
  }
  const wd = weekdayOf(meta.number);
  return {
    puzzle: dailyPuzzle(meta.number),
    title: `Gaffer #${meta.number}`,
    author: null,
    stars: STARS[wd] ?? 3,
    weekday: WEEKDAYS[wd] ?? '',
  };
};

export const getStats = async (pid: string): Promise<Stats> => {
  const [plays, solves] = await Promise.all([redis.hLen(`plays:${pid}`), redis.zCard(`lb:${pid}`)]);
  let medianMs: number | null = null;
  let fastest: LeaderRow | null = null;
  if (solves > 0) {
    const mid = Math.floor((solves - 1) / 2);
    const [m] = await redis.zRange(`lb:${pid}`, mid, mid, { by: 'rank' });
    medianMs = m ? m.score : null;
    const [f] = await redis.zRange(`lb:${pid}`, 0, 0, { by: 'rank' });
    fastest = f ? { rank: 1, user: f.member, timeMs: f.score } : null;
  }
  return { plays, solves, medianMs, fastest };
};

export const getLeaderboard = async (pid: string, n = 10): Promise<LeaderRow[]> => {
  const rows = await redis.zRange(`lb:${pid}`, 0, n - 1, { by: 'rank' });
  return rows.map((r, i) => ({ rank: i + 1, user: r.member, timeMs: r.score }));
};

export const getMine = async (pid: string, user: string | null): Promise<MyResult> => {
  if (!user) return { solved: false, timeMs: null, rank: null, beat: null };
  const [score, rank, total] = await Promise.all([
    redis.zScore(`lb:${pid}`, user),
    redis.zRank(`lb:${pid}`, user),
    redis.zCard(`lb:${pid}`),
  ]);
  if (score === undefined || rank === undefined) return { solved: false, timeMs: null, rank: null, beat: null };
  const beat = total > 1 ? Math.round(((total - 1 - rank) / (total - 1)) * 100) : 100;
  return { solved: true, timeMs: score, rank: rank + 1, beat };
};

export const getStreak = async (user: string | null): Promise<Streak> => {
  if (!user) return { current: 0, best: 0 };
  const h = await redis.hGetAll(`streak:${user}`);
  const last = Number(h.last ?? 0);
  let current = Number(h.cur ?? 0);
  // a streak survives until a full day is missed
  if (last < dayNumber() - 1) current = 0;
  return { current, best: Number(h.best ?? 0) };
};

export const bumpStreak = async (user: string, n: number): Promise<Streak> => {
  const h = await redis.hGetAll(`streak:${user}`);
  const last = Number(h.last ?? 0);
  let cur = Number(h.cur ?? 0);
  let best = Number(h.best ?? 0);
  if (n <= last) return { current: last < dayNumber() - 1 ? 0 : cur, best };
  cur = last === n - 1 ? cur + 1 : 1;
  best = Math.max(best, cur);
  await redis.hSet(`streak:${user}`, { last: String(n), cur: String(cur), best: String(best) });
  return { current: cur, best };
};

export const dailyTitle = (n: number) => {
  const wd = weekdayOf(n);
  const stars = STARS[wd] ?? 3;
  return `Gaffer #${n} · ${WEEKDAYS[wd]} · ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)} · Light every actor on set`;
};

export const postUrl = (postId: string) => `https://www.reddit.com/r/${context.subredditName}/comments/${postId.replace(/^t3_/, '')}`;

/** Creates today's daily post once. Returns the post id. */
export const ensureDailyPost = async (n = dayNumber()): Promise<{ id: string; created: boolean }> => {
  const key = `daily:${n}`;
  const existing = await redis.get(key);
  if (existing) return { id: existing, created: false };
  const post = await reddit.submitCustomPost({
    title: dailyTitle(n),
    postData: { kind: 'daily', number: n },
    textFallback: { text: `Gaffer #${n}: today's light puzzle. Open this post on new Reddit or the app to play.` },
  });
  await redis.set(key, post.id);
  await redis.set('daily:latest', String(n));
  try {
    await post.sticky(1);
  } catch (e) {
    console.log('sticky failed', e);
  }
  // wrap-up comment on yesterday's post
  const prev = await redis.get(`daily:${n - 1}`);
  if (prev) {
    try {
      const s = await getStats(`d${n - 1}`);
      const fastest = s.fastest ? ` Fastest gaffer: u/${s.fastest.user} in ${fmtTime(s.fastest.timeMs)}.` : '';
      const median = s.medianMs !== null ? ` Median time ${fmtTime(s.medianMs)}.` : '';
      await reddit.submitComment({
        id: prev as `t3_${string}`,
        text: `🎬 That's a wrap on Gaffer #${n - 1}! ${s.solves} of ${s.plays} players lit the set.${fastest}${median}\n\nToday's set is up: ${postUrl(post.id)}`,
      });
    } catch (e) {
      console.log('wrap comment failed', e);
    }
  }
  return { id: post.id, created: true };
};
