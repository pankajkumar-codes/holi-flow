# Changelog

Player-facing changes, newest first. One entry per pull request.

## Unreleased

### Level editor (developer tool)
- `editor.html` (served by `npm run dev`, not part of the production build): draw a picture with the game's palette, set track spaces, lanes and pichkari sizes, and check it with the solver. It reports whether the level can be won, how many random players lose, and writes a ready-to-paste `src/levels/pictures.ts` entry.
- **Play-test** opens the real game on that level (`index.html?editor=1`); nothing is saved to progress.
