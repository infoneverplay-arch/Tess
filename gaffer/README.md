# Gaffer: a daily light puzzle for Reddit

You're the gaffer on a film set. The lamp is hot, the actors are on their marks, and the director wants everyone lit. Place bounce boards so one beam of light reaches every actor.

A new set goes up every day at 00:01 UTC. Monday is gentle and the week gets harder through Sunday.

## How to play

- **Tap a square** to place a bounce board ( / ). Tap again to flip it ( \ ), and a third time to take it away.
- You get a fixed number of boards each day. The puzzle always needs every one of them.
- **Light every actor.** Light passes through actors, so one beam can hit several.
- **Flags** (black squares) block light. **Steel mirrors** with a bolt are part of the set and can't be moved.
- **Gels** color the beam red or blue. An actor with a red or blue ring only counts when light of that color reaches them.
- The beam updates instantly as you build, and actors glow as they light up. Light them all and it's a wrap.

## Community features

- **Call sheet:** a leaderboard of the fastest solve times for each set.
- **Post my time:** adds your time to the post's comments with one tap, so the comment thread becomes the day's scoreboard.
- **Streaks:** solve the daily set on consecutive days to grow your streak.
- **Wrap comment:** when the new daily set goes up, the app comments on yesterday's post with how many players solved it, the median time and the fastest gaffer.
- **Set builder:** anyone can build a set (6×6, 7×7 or 8×8), light it with their own boards to prove it works, and publish it as a new playable post. Players get the same number of boards, and the solution stays hidden. Set names come from a fixed list, so there's no free text to moderate.

## Daily content

The app ships with 420 generated puzzles, 60 for each weekday, so it can post a fresh set every day for more than a year with no one maintaining it. Every puzzle was checked by a solver: it must be solvable, it must need every board it gives you, and harder days only allow one or two solutions. Community sets add more on top.

## For moderators

- Install the app and it posts today's set right away. After that, a scheduled job posts each day's set and pins it.
- Moderators can also post today's set from the subreddit menu: **Post today's Gaffer**.

## Development

```bash
npm install
npm run dev               # devvit playtest
node tools/gen-puzzles.ts # regenerate the puzzle pools (src/shared/puzzles.json)
```

Stack: Devvit Web (React 19, Vite, Tailwind 4), a Hono server, Redis for stats, leaderboards and streaks, and the scheduler for daily posts. The rules engine in `src/shared/engine.ts` is shared by the client, the server (which checks every submitted solution) and the generator.
