# makefun-soccer-game-01

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ysqzcy/makefun-soccer-game-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ysqzcy/makefun-soccer-game-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Backstreet Cup** — an original five-a-side street soccer game that plays offline in a desktop browser. Two neighbourhood teams, the teal **Harbor Cats** and the orange **Ember Foxes**, meet on a floodlit backstreet pitch in front of a jumping crowd. First to 3 goals wins, or the best score when the 2:00 clock runs out. No libraries, no network requests: plain canvas, hand-drawn kits, and synthesised sound.

## How it plays

- You control the Harbor Cats. Control switches automatically to the Cat nearest the ball, marked with a gold ring and arrow.
- **Move** with WASD or the arrow keys. **Shift** sprints — watch the stamina bar, it drains fast and refills while you jog.
- **X** passes to the most open teammate up the pitch (a dotted lane shows where it will go). **Space** shoots at goal; **clicking anywhere** shoots at that spot instead.
- The ball has real weight: it rolls, bounces off the touchlines, rises on a shot and drops back down. Tackles can nick it away, goalkeepers smother hard shots and play the ball out.
- The Foxes press in pairs, dribble at your goal and shoot from range; your teammates hold their shape and push up for the outlet pass. After every goal the crowd jumps and the other side kicks off.
- Scoreboard and clock sit at the top of the pitch. **P** pauses, **M** mutes, **R** starts a new match after full time.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Or open `game/index.html` directly — everything it loads is a file under `game/`.

## Files

- `game/` — the game itself: `index.html` plus `src/` modules, one job each (`world` runs the match, `teams` runs the AI, `physics` moves the ball, `render` draws it, `audio` synthesises the sound, `shots` stages the screenshot scenes).
- `screenshots/` — four real renders of the game: kickoff, an attack, a goal, and full time.
- `main.ts` — the entry program (Node 22): copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
