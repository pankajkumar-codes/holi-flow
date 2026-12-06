# Changelog

Player-facing changes, newest first. One entry per pull request.

## Unreleased

### Keyboard controls
- On computers, keys 1-9 send the front pichkari of each lane (a small number shows on each card), Space or Enter continues a tip or presses the main button on the win/stuck sheet, R plays again, H shows a hint, Esc goes back.
- The hint under the queue reads "Click, or press 1-N" on devices without a touch screen.

### Undo last pichkari
- The "Stuck!" sheet now offers **Undo last** next to **Try again**. It rewinds to the moment before your last pichkari went on, keeps everything you had painted, and waits for your next tap so you can pick a different one.
- Normal levels only. The Daily Rang has no Undo, so every leaderboard run is a clean one.
- New analytics events `undo_used` and `undo_failed`; an undo restart does not count as a new `level_start`.
