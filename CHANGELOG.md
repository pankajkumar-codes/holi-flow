# Changelog

Player-facing changes, newest first. One entry per pull request.

## Unreleased

### Undo last pichkari
- The "Stuck!" sheet now offers **Undo last** next to **Try again**. It rewinds to the moment before your last pichkari went on, keeps everything you had painted, and waits for your next tap so you can pick a different one.
- Normal levels only. The Daily Rang has no Undo, so every leaderboard run is a clean one.
- New analytics events `undo_used` and `undo_failed`; an undo restart does not count as a new `level_start`.

### Water balloons
- New booster from level 6: tap the balloon next to the back button, then tap the picture. It paints every pixel of that colour in the 3x3 around where it lands (and bursts gulaal there).
- Shot counts stay exact: the same number of shots of that colour come out of the queue (back of the lanes first, then from pichkaris on the track).
- You start with 3 and earn one for every 3rd new picture, up to 9. Not available on the Daily Rang, so the leaderboard stays fair.
- **Undo last** works with balloons too: undoing a throw takes the paint back and returns the balloon; undoing a later pichkari keeps the balloon's paint.
- One-time tip the first time balloons appear. New analytics event `balloon_used`.
