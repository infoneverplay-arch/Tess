import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import { simulate, solve, validatePuzzle, verify, type Placement, type Puzzle } from '../../shared/engine';
import { dayNumber } from '../../shared/daily';
import {
  SET_NAMES,
  type CommentResponse,
  type ErrorResponse,
  type InitResponse,
  type PublishRequest,
  type PublishResponse,
  type SolveRequest,
  type SolveResponse,
} from '../../shared/api';
import {
  bumpStreak,
  fmtTime,
  getLeaderboard,
  getMine,
  getStats,
  getStreak,
  loadPuzzle,
  postUrl,
  readMeta,
  type StoredSet,
} from '../core/game';

export const api = new Hono();

const err = (message: string) => ({ status: 'error', message }) satisfies ErrorResponse;

api.get('/init', async (c) => {
  const { postId } = context;
  if (!postId) return c.json(err('postId missing'), 400);
  try {
    const meta = readMeta();
    const [loaded, username] = await Promise.all([loadPuzzle(meta), reddit.getCurrentUsername()]);
    const user = username ?? null;
    const pid = loaded.puzzle.id;
    const [stats, me, streak, leaderboard, todayId] = await Promise.all([
      getStats(pid),
      getMine(pid, user),
      getStreak(user),
      getLeaderboard(pid),
      redis.get(`daily:${dayNumber()}`),
    ]);
    return c.json<InitResponse>({
      type: 'init',
      postId,
      kind: meta.kind,
      number: meta.number,
      weekday: loaded.weekday,
      stars: loaded.stars,
      title: loaded.title,
      author: loaded.author,
      puzzle: loaded.puzzle,
      username: user,
      stats,
      me,
      streak,
      leaderboard,
      todayPostUrl: todayId && todayId !== postId ? postUrl(todayId) : null,
    });
  } catch (e) {
    console.error('init failed', e);
    return c.json(err('Could not load the set'), 500);
  }
});

api.post('/start', async (c) => {
  try {
    const meta = readMeta();
    const { puzzle } = await loadPuzzle(meta);
    const user = (await reddit.getCurrentUsername()) ?? context.loid ?? null;
    if (user) await redis.hSetNX(`plays:${puzzle.id}`, user, String(Date.now()));
    return c.json({ ok: true });
  } catch (e) {
    console.error('start failed', e);
    return c.json({ ok: false });
  }
});

api.post('/solve', async (c) => {
  try {
    const body = await c.req.json<SolveRequest>();
    const meta = readMeta();
    const { puzzle } = await loadPuzzle(meta);
    const placed: Placement = body && typeof body.placed === 'object' && body.placed ? body.placed : {};
    if (!verify(puzzle, placed)) return c.json(err('That lighting setup does not light every actor.'), 400);
    const timeMs = Math.min(Math.max(Math.round(Number(body.timeMs) || 0), 1000), 24 * 3600 * 1000);
    const user = (await reddit.getCurrentUsername()) ?? null;
    const pid = puzzle.id;
    let firstSolve = false;
    const setupKey = Object.keys(placed)
      .map(Number)
      .sort((a, b) => a - b)
      .map((k) => `${k}${placed[k]}`)
      .join(',');
    let streak = await getStreak(user);
    if (user) {
      const prior = await redis.zScore(`lb:${pid}`, user);
      if (prior === undefined) {
        firstSolve = true;
        await redis.zAdd(`lb:${pid}`, { member: user, score: timeMs });
        await redis.hSetNX(`plays:${pid}`, user, String(Date.now()));
        if (meta.kind === 'daily' && meta.number >= dayNumber() - 1) streak = await bumpStreak(user, meta.number);
        await redis.hIncrBy('totals', 'solves', 1);
        await redis.zIncrBy(`setups:${pid}`, setupKey, 1);
      }
    }
    const [stats, me, leaderboard, sameCount] = await Promise.all([
      getStats(pid),
      getMine(pid, user),
      getLeaderboard(pid),
      redis.zScore(`setups:${pid}`, setupKey),
    ]);
    const sameSetup = stats.solves > 0 && sameCount !== undefined ? Math.round((sameCount / stats.solves) * 100) : null;
    const t = me.timeMs ?? timeMs;
    const label = meta.kind === 'daily' ? `Gaffer #${meta.number}` : 'a community set';
    const lit = simulate(puzzle, placed).actors.length;
    const shareText =
      `🎬 Lit ${label} in ${fmtTime(t)}: ${lit}/${lit} actors, ${Object.keys(placed).length} bounce boards` +
      (me.beat !== null && stats.solves > 1 ? `, faster than ${me.beat}% of gaffers` : '') +
      (streak.current > 1 ? ` · 🔥 ${streak.current}-day streak` : '');
    return c.json<SolveResponse>({ type: 'solve', ok: true, firstSolve, me, stats, streak, leaderboard, shareText, sameSetup });
  } catch (e) {
    console.error('solve failed', e);
    return c.json(err('Could not save your time'), 500);
  }
});

api.post('/comment', async (c) => {
  const { postId } = context;
  if (!postId) return c.json(err('postId missing'), 400);
  try {
    const meta = readMeta();
    const { puzzle } = await loadPuzzle(meta);
    const user = await reddit.getCurrentUsername();
    if (!user) return c.json<CommentResponse>({ type: 'comment', ok: false, message: 'Log in to post your time.' });
    const t = await redis.zScore(`lb:${puzzle.id}`, user);
    if (t === undefined) return c.json<CommentResponse>({ type: 'comment', ok: false, message: 'Solve the set first.' });
    const posted = await redis.hSetNX(`commented:${puzzle.id}`, user, '1');
    if (!posted) return c.json<CommentResponse>({ type: 'comment', ok: false, message: 'You already posted your time here.' });
    const [me, streak] = await Promise.all([getMine(puzzle.id, user), getStreak(user)]);
    const text =
      `🎬 Lit the set in **${fmtTime(t)}**` +
      (me.rank ? ` (#${me.rank} so far)` : '') +
      (streak.current > 1 ? ` · 🔥 ${streak.current}-day streak` : '');
    try {
      await reddit.submitComment({ id: postId, text, runAs: 'USER' });
    } catch (e) {
      await redis.hDel(`commented:${puzzle.id}`, [user]);
      throw e;
    }
    return c.json<CommentResponse>({ type: 'comment', ok: true, message: 'Your time is in the comments!' });
  } catch (e) {
    console.error('comment failed', e);
    return c.json<CommentResponse>({ type: 'comment', ok: false, message: 'Could not post the comment.' });
  }
});

api.post('/publish', async (c) => {
  try {
    const user = await reddit.getCurrentUsername();
    if (!user) return c.json<PublishResponse>({ type: 'publish', ok: false, message: 'Log in to publish a set.' });
    const body = await c.req.json<PublishRequest>();
    const p = body?.puzzle as Puzzle;
    const invalid = validatePuzzle(p);
    if (invalid) return c.json<PublishResponse>({ type: 'publish', ok: false, message: invalid });
    const solution: Placement = body.solution ?? {};
    const boards = Object.keys(solution).length;
    if (boards < 1) return c.json<PublishResponse>({ type: 'publish', ok: false, message: 'Place at least one bounce board.' });
    const clean: Puzzle = { id: 'set', size: p.size, rows: p.rows, lamp: p.lamp, boards };
    if (!verify(clean, solution))
      return c.json<PublishResponse>({ type: 'publish', ok: false, message: 'Your boards must light every actor.' });
    // no free text: names come from a fixed list
    const name = (SET_NAMES as readonly string[]).includes(body.name) ? body.name : SET_NAMES[0];
    // rate limit: 3 sets per user per day
    const today = dayNumber();
    const made = await redis.incrBy(`made:${user}:${today}`, 1);
    await redis.expire(`made:${user}:${today}`, 2 * 86400);
    if (made > 3) return c.json<PublishResponse>({ type: 'publish', ok: false, message: 'You can publish 3 sets a day.' });
    // the set can be solved with fewer boards? then lower the budget
    const easier = solve(clean, boards - 1, 1);
    if (easier.count > 0 && Number.isFinite(easier.min)) clean.boards = Math.max(1, easier.min);
    const id = String(await redis.incrBy('setcount', 1));
    const stored: StoredSet = { puzzle: clean, author: user, name, number: Number(id), createdAt: Date.now() };
    await redis.set(`set:${id}`, JSON.stringify(stored));
    const post = await reddit.submitCustomPost({
      title: `Community set #${id}: "${name}" by u/${user} · ${clean.boards} bounce boards`,
      postData: { kind: 'set', number: Number(id), setId: id },
      textFallback: { text: `A Gaffer light puzzle built by u/${user}. Open on new Reddit or the app to play.` },
    });
    await redis.zAdd('sets', { member: id, score: Date.now() });
    return c.json<PublishResponse>({ type: 'publish', ok: true, message: 'Your set is live!', url: postUrl(post.id) });
  } catch (e) {
    console.error('publish failed', e);
    return c.json<PublishResponse>({ type: 'publish', ok: false, message: 'Could not publish the set.' });
  }
});
