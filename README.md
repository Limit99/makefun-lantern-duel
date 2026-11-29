[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Limit99/makefun-lantern-duel/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Limit99/makefun-lantern-duel/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

# Lantern Duel — Kobar vs Tirta

A complete, original two-player fighting game for the [make.fun bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200). Two lantern spirits duel on a bridge at dusk: **Kobar**, the ember fox, against **Tirta**, the tide heron. First to 2 rounds takes the match.

## How to play

Two players share one keyboard. Open `game/index.html` (or run `node serve.ts` and open http://localhost:8080) and press Space or click to fight.

| | P1 — Kobar | P2 — Tirta |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block / crouch | S (hold back also blocks) | ↓ |
| Jab (fast, short) | F | , |
| Heavy slash (slow, long, big knockback) | G | . |
| Lantern bolt (projectile, costs 30 meter) | H | / |

Land hits to charge your meter. Blocking eats only chip damage. Best of 3 rounds, 60-second timer, hitstop freeze frames, hit sparks, floating damage numbers and synthesised sound effects (WebAudio, no files). Press P to pause, M to mute, R or Enter for a rematch.

## Layout

- `game/` — the playable game as static files: `index.html` plus ES modules under `src/` (`config`, `random`, `input`, `audio`, `fighter`, `world`, `render`, `shots`, `main`). No build step, no network request.
- `screenshots/` — 3 real renders of the game's own code (title, mid-fight, KO).
- `main.ts` — the Node 22 entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
