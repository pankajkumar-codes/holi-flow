# Changelog

Player-facing changes, newest first. One entry per pull request.

## Unreleased

### Undo last pichkari
- The "Stuck!" sheet now offers **Undo last** next to **Try again**. It rewinds to the moment before your last pichkari went on, keeps everything you had painted, and waits for your next tap so you can pick a different one.
- Normal levels only. The Daily Rang has no Undo, so every leaderboard run is a clean one.
- New analytics events `undo_used` and `undo_failed`; an undo restart does not count as a new `level_start`.
