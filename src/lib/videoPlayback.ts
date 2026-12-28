import { useEffect, useRef } from 'react';

/**
 * One demo video at a time, app-wide.
 *
 * Demo videos are YouTube iframes (and, for legacy media, <video>). An iframe
 * keeps playing its audio as long as it stays mounted — and in the exercise
 * library every card stays mounted in the list, so playing a second video
 * used to leave the first one audible in the background.
 *
 * The rule is simple: when a player starts, it announces itself on
 * `forge:video-play`; every other player stops (unmounts its iframe/video)
 * on hearing an announcement from a different id.
 */

export const VIDEO_PLAY_EVENT = 'forge:video-play';

/** Announce that the video with this id started playing; all others stop. */
export function announceVideoPlay(id: string) {
  window.dispatchEvent(new CustomEvent<string>(VIDEO_PLAY_EVENT, { detail: id }));
}

/**
 * Stops this player whenever a *different* video announces playback.
 * `stop` is read through a ref, so the subscription is created once and the
 * callback never goes stale.
 */
export function useStopVideoOnOtherPlay(id: string, stop: () => void) {
  const stopRef = useRef(stop);
  stopRef.current = stop;
  useEffect(() => {
    const onPlay = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id) stopRef.current();
    };
    window.addEventListener(VIDEO_PLAY_EVENT, onPlay);
    return () => window.removeEventListener(VIDEO_PLAY_EVENT, onPlay);
  }, [id]);
}
