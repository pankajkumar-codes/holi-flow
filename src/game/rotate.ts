/**
 * Portrait-only game: on a phone held sideways, index.html covers the game with "Turn your phone
 * upright". The game also pauses under that cover, so pichkaris don't keep running unseen (QA3-7).
 */
export const ROTATE_QUERY = '(orientation: landscape) and (max-height: 500px)';

/** Calls onChange(true) while the phone is sideways and onChange(false) once it is upright again. */
export function watchRotate(onChange: (sideways: boolean) => void, mq: MediaQueryList | null = window.matchMedia?.(ROTATE_QUERY) ?? null): void {
  if (!mq) return;
  if (mq.matches) onChange(true);
  mq.addEventListener('change', (e) => onChange(e.matches));
}

/**
 * Pause reasons from different places (an ad break, a sideways phone). The game runs only when
 * none is left, so the end of an ad doesn't restart a game that is still turned sideways.
 */
export function pauseReasons(pause: () => void, resume: () => void) {
  const held = new Set<string>();
  return {
    hold(why: string) {
      if (!held.size) pause();
      held.add(why);
    },
    release(why: string) {
      if (!held.delete(why)) return;
      if (!held.size) resume();
    },
    get paused() {
      return held.size > 0;
    },
  };
}
