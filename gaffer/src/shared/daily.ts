import pools from './puzzles.json';
import type { Puzzle } from './engine';

/** Day 1 is 2026-12-01 (UTC). */
export const EPOCH = Date.UTC(2026, 11, 1);
export const DAY_MS = 86_400_000;
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
/** Difficulty in stars by weekday (Monday easiest, Sunday hardest). */
export const STARS = [5, 1, 2, 2, 3, 4, 4] as const;

export const dayNumber = (now = Date.now()) => Math.floor((now - EPOCH) / DAY_MS) + 1;

export const weekdayOf = (n: number) => new Date(EPOCH + (n - 1) * DAY_MS).getUTCDay();

export const dailyPuzzle = (n: number): Puzzle => {
  const wd = weekdayOf(n);
  const pool = (pools as Puzzle[][])[wd]!;
  const week = Math.floor((n - 1) / 7);
  const p = pool[((week % pool.length) + pool.length) % pool.length]!;
  return { ...p, id: `d${n}` };
};
