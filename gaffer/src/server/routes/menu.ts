import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { ensureDailyPost, postUrl } from '../core/game';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const { id, created } = await ensureDailyPost();
    return c.json<UiResponse>({ showToast: created ? "Today's Gaffer is up" : "Today's Gaffer was already posted", navigateTo: postUrl(id) }, 200);
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create post' }, 400);
  }
});
