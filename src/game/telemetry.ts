/**
 * Analytics without personal data. Events go to PostHog only when VITE_POSTHOG_KEY is set
 * at build time; otherwise this is a no-op. No cookies, no IP storage (configure the
 * project with "Discard client IP data"), anonymous device id only.
 */
const KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const HOST = (import.meta.env.VITE_POSTHOG_HOST as string | undefined) ?? 'https://eu.i.posthog.com';

export type EventName = 'level_start' | 'level_win' | 'level_fail' | 'level_quit' | 'daily_complete' | 'tutorial_skip' | 'hint_used';

export function track(event: EventName, props: Record<string, string | number | boolean> = {}): void {
  if (!KEY) return;
  let id = 'anon';
  try {
    id = localStorage.getItem('holiflow.device') ?? 'anon';
  } catch {
    /* storage blocked */
  }
  const body = JSON.stringify({ api_key: KEY, event, distinct_id: id, properties: { ...props, $process_person_profile: false } });
  try {
    navigator.sendBeacon?.(`${HOST}/capture/`, body) || void fetch(`${HOST}/capture/`, { method: 'POST', body, keepalive: true });
  } catch {
    /* never let analytics break the game */
  }
}
