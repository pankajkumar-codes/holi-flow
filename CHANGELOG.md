# Changelog

Player-facing changes, newest first. One entry per pull request.

## Unreleased

### Colour-blind checks
- New automated check that every pair of colours stays clearly different under protanopia, deuteranopia and tritanopia simulations (Machado 2009, CIEDE2000): at least 9 apart (CIEDE2000) across the whole palette, within every level and in the next 400 Daily Rangs. Everything passes today. The closest pair is magenta vs orange for tritanopia (9.2), which appears in some Daily pictures; in the 100 main levels the closest is saffron vs turmeric for deuteranopia (10.5).
- QA preview: open the game with `?cvd=protan`, `?cvd=deutan` or `?cvd=tritan` to see the whole screen as a player with that colour vision would. It is left on in every build on purpose, so designers, QA and players can check any screen; it does nothing without the parameter.
