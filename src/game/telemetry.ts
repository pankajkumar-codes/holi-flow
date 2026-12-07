/**
 * Analytics without personal data. Events go to PostHog only when VITE_POSTHOG_KEY is set
 * at build time; otherwise this is a no-op. No cookies, no IP storage (configure the
 * project with "Discard client IP data"). Events carry their own random analytics id, which
 * is never sent to our backend or linked to a signed-in account, and is replaced when the
 * player deletes their data.
 */
const KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const HOST = (import.meta.env.VITE_POSTHOG_HOST as string | undefined) ?? 'https://eu.i.posthog.com';

/** Analytics-only id, separate from the backend device id. */
export const AID = 'holiflow.aid';

export type EventName = 'level_start' | 'level_win' | 'level_fail' | 'level_quit' | 'daily_complete' | 'tutorial_skip' | 'hint_used' | 'undo_used' | 'undo_failed' | 'balloon_used' | 'share_picture' | 'signup_prompt' | 'signup_done' | 'signup_later' | 'install_prompt' | 'install_done';

export function track(event: EventName, props: Record<string, string | number | boolean> = {}): void {
  if (!KEY) return;
  let id = 'anon';
  try {
    id = localStorage.getItem(AID) ?? '';
    if (!id) {
      id = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(AID, id);
    }
  } catch {
    id = 'anon';
  }
  const body = JSON.stringify({ api_key: KEY, event, distinct_id: id, properties: { ...props, $process_person_profile: false } });
  try {
    navigator.sendBeacon?.(`${HOST}/capture/`, body) || void fetch(`${HOST}/capture/`, { method: 'POST', body, keepalive: true });
  } catch {
    /* never let analytics break the game */
  }
}
