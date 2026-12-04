import { Hono } from 'hono';
import { ensureDailyPost } from '../core/game';

export const schedulerRoutes = new Hono();

schedulerRoutes.post('/daily-post', async (c) => {
  try {
    const r = await ensureDailyPost();
    console.log('daily post', r);
    return c.json({ status: 'ok' }, 200);
  } catch (e) {
    console.error('daily post failed', e);
    return c.json({ status: 'error' }, 500);
  }
});
