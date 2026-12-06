# Changelog

Player-facing changes, newest first. One entry per pull request.

## Unreleased

### Mohalla boards (friends leaderboard)
- After the Daily Rang, **Today's board** shows the fastest times in the world, and on a tab for each mohalla you belong to.
- **Start a mohalla with friends** makes a 6-letter code; **Invite** shares a link (or copies it). Opening the link joins the mohalla and shows its board. No account needed: an anonymous device id plus an optional nickname you type on the board.
- A nickname you type shows on the board straight away, and **Leave** takes you off that mohalla's board for everyone. Your own row is marked by the server (device ids never come back).
- Hindi nicknames now keep their vowel signs (the server used to strip them).
- Only appears once the game has its backend (VITE_API_URL); offline builds look the same as before.
