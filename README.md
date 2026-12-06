# Holi Flow

An original, colourful pixel-painting puzzle for web and (later) Android. Send pichkaris (water guns) round the parikrama (loop track) and paint the picture, one pixel at a time.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests + every shipped level proven solvable
npm run e2e        # Playwright: plays levels 1-3 at phone and desktop size
npm run levels     # rebuild src/levels/levels.json from src/levels/pictures.ts
npm run build      # production web build in dist/
# Level editor (developer only): npm run dev, then open http://localhost:5173/editor.html
```

## Layout

- `src/core/` — pure TypeScript game logic, no rendering. Engine, track geometry, solver, level generator, palette. The UI, the solver, tests and (later) the server all use this same code.
- `src/game/` — Phaser 3 scenes, theme, synthesised audio, strings (English and Hindi), local save.
- `src/levels/` — hand-drawn pictures and the generated, solver-checked level file.
- `tests/` — Vitest unit tests. `e2e/` — Playwright tests.

See `ARCHITECTURE.md` for the rules and design decisions.
