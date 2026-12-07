# Assets and credits

| Asset | Source | Licence |
|---|---|---|
| All pictures (src/levels/pictures*.ts, src/levels/drawn.ts, procedural patterns) | Drawn for Holi Flow: drawn.ts is rendered from the shape drawings in scripts/art/ | Original, owned by the project |
| UI art (pichkari, track, icons) | Drawn in code from the Designer's mocks (team/design) | Original |
| All sounds (splash, dhol, bell, tap, fail) | Synthesised at runtime with Web Audio (src/game/audio.ts) | Original |
| Font: Baloo 2 | Google Fonts, Ek Type | SIL Open Font License 1.1 |
| Game engine: Phaser 3.90.0 | phaser.io | MIT |

No real brands, logos, film stills, celebrities or religious figures are drawn.

Why the pictures are drawn rather than converted from photos: in December 2026 about 900 CC0 photos and 300 CC0 drawings from Wikimedia Commons were run through scripts/photo-to-level.py at 24x24. Almost none stayed recognisable at that size (they came out as brown and grey patches), so the level pictures are drawn as simple shapes instead. The converter's `--method mode` option, added then, works well on flat clip art if a good CC0 source turns up; credit any such picture here.
