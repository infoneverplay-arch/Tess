import type { Placement, Puzzle } from './engine';

export type PostKind = 'daily' | 'set';

export type LeaderRow = { rank: number; user: string; timeMs: number };

export type Stats = {
  plays: number;
  solves: number;
  /** Median solve time in ms, if anyone solved. */
  medianMs: number | null;
  fastest: LeaderRow | null;
};

export type MyResult = {
  solved: boolean;
  timeMs: number | null;
  rank: number | null;
  /** Share of solvers you beat, 0..100 */
  beat: number | null;
};

export type Streak = { current: number; best: number };

export type InitResponse = {
  type: 'init';
  postId: string;
  kind: PostKind;
  number: number;
  weekday: string;
  stars: number;
  title: string;
  author: string | null;
  puzzle: Puzzle;
  username: string | null;
  stats: Stats;
  me: MyResult;
  streak: Streak;
  leaderboard: LeaderRow[];
  todayPostUrl: string | null;
};

export type SolveRequest = { placed: Placement; timeMs: number; taps: number };

export type SolveResponse = {
  type: 'solve';
  ok: boolean;
  firstSolve: boolean;
  me: MyResult;
  stats: Stats;
  streak: Streak;
  leaderboard: LeaderRow[];
  shareText: string;
  /** Share of solvers (0..100) who used exactly the same boards. */
  sameSetup: number | null;
};

export type CommentResponse = { type: 'comment'; ok: boolean; message: string };

export type PublishRequest = { puzzle: Puzzle; solution: Placement; name: string };
export type PublishResponse = { type: 'publish'; ok: boolean; message: string; url?: string };

export type ErrorResponse = { status: 'error'; message: string };

/** Set names players can pick from (keeps titles free of moderation issues). */
export const SET_NAMES = [
  'Night Exterior',
  'Interrogation Room',
  'Diner at 2 AM',
  'Rooftop Chase',
  'Noir Office',
  'Music Video',
  'Sci-Fi Corridor',
  'Haunted Hallway',
  'Talk Show',
  'Western Saloon',
  'Car Commercial',
  'Wedding Toast',
] as const;
