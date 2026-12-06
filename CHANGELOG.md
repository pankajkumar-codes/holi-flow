# Changelog

Player-facing changes, newest first. One entry per pull request.

## Unreleased

### Colour-blind checks
- New automated check that every pair of colours stays clearly different under protanopia, deuteranopia and tritanopia simulations (Machado 2009, CIEDE2000): at least 9 apart across the whole palette, and at least 10 apart within any level. All 100 levels pass today; the closest pair is saffron vs turmeric for deuteranopia (10.5).
- QA preview: open the game with `?cvd=protan`, `?cvd=deutan` or `?cvd=tritan` to see the whole screen as a player with that colour vision would.
