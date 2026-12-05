# Deploying Holi Flow (web)

Everything runs on Cloudflare's free tier: Pages for the game, a Worker + D1 for the Daily Rang leaderboard.

## One-time setup (needs the owner's Cloudflare account)
1. Create an API token with "Cloudflare Pages: Edit", "Workers Scripts: Edit" and "D1: Edit"; save it as the repo secret `CLOUDFLARE_API_TOKEN`, and the account ID as `CLOUDFLARE_ACCOUNT_ID`.
2. `cd worker && npx wrangler d1 create holi-flow` and paste the database id into `worker/wrangler.toml`.
3. `npx wrangler d1 execute holi-flow --remote --file=schema.sql`
4. `npx wrangler deploy` (from `worker/`), then set `ALLOWED_ORIGINS` to the game's URL: `npx wrangler secret put ALLOWED_ORIGINS`.

## Each release
```bash
VITE_API_URL=https://holi-flow-api.<account>.workers.dev npm run build
npx wrangler pages deploy dist --project-name holi-flow
```
Optional analytics: add `VITE_POSTHOG_KEY` (PostHog project with "Discard client IP data" on).

## Web game portals
`src/platform/index.ts` is the single place for portal SDKs (gameplay start/stop, happy time, rewarded ads). Add an adapter and call `setPlatform()` in `src/main.ts` for a portal build.
