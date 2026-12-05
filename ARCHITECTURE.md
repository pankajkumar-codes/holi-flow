# Architecture

## Rules (src/core/engine.ts)

- The picture is a W x H grid; `-1` cells are empty. The loop track has `2W + 2H` positions, clockwise from the top-left; each position looks straight into one row or column.
- `deploy(lane)` puts the front pichkari of a lane on position 0 if a slot is free and position 0 is empty.
- Each tick, every pichkari on the track fires at the **first unpainted cell in its line of sight** if that cell is its colour (exposure rule), then moves one step. Empty pichkaris leave.
- Win: every pixel painted. Lose: all slots full and a full lap passes with no hit. With the queue empty and exact shot counts, the game cannot get stuck, so this is the only lose state.
- Shots in the queue always equal the pixel counts exactly (validated on load).

## Levels

`scripts/build-levels.ts` turns ASCII pictures into levels: it generates a queue with a seeded RNG, keeps only seeds the solver can win, and picks the one whose random-player fail rate lands in that level's target band. The unit tests re-prove every shipped level.

## Solver (src/core/solver.ts)

Depth-first search over deploy choices (deploy lane k now, or wait until a pichkari leaves), with a visited-state table. Returns a move list that `replay()` verifies. `rateDifficulty()` plays random games to estimate the fail rate.

## Decisions

- D-001 Phaser 3.90 (latest 3.x, pinned) rather than Phaser 4, for its stable, well-known API. Logical canvas 720x1280 portrait, FIT scaling.
- D-002 Sounds are synthesised with Web Audio at runtime: original by construction, zero download.
- D-003 Save data in localStorage for now; IndexedDB comes with the album in step 2.
- D-004 Mixed colours ship as one two-colour ("jodi") pichkari. Side-by-side mixing is still in the engine (`mixes`) but unused: with exact shot counts it made levels near-unwinnable for players.
- D-005 Backend: Cloudflare Worker + D1 (`worker/`). The server replays submitted moves with the same engine and stores the ticks it computes. Anonymous device id, optional nickname, rate limits, delete-my-data endpoint.
- D-006 Analytics through `src/game/telemetry.ts` (PostHog, no IP, no cookies), off unless a key is set at build time. Portal/ads through `src/platform/`.

### D-007 Optional sign-in, never required (owner decision, 2026-12-05)
After the 5th finished picture (and once more after the 20th) a sheet offers Google sign-in to keep progress across devices; "Maybe later" always works. Forced sign-up was rejected: web portals refuse games that gate play, and the spec's leaderboards need no account. Accounts live in D1 (`accounts`, `sessions`; tokens stored hashed). `DELETE /api/me` with the session token removes the account, its sessions and every row of its device. Analytics use a separate random id that is never linked to an account, so there is nothing to delete there.
