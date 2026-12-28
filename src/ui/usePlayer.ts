// The one player on the page. A clip plays from its start and stops at its end.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Clip } from '../clips/clips.ts';

export function usePlayer() {
  const video = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [paused, setPaused] = useState(true);
  const [clip, setClip] = useState<Clip | null>(null);

  // timeupdate comes four times a second, which would run a clip past its cut, so each drawn frame is read.
  useEffect(() => {
    let request = 0;
    const read = () => {
      const element = video.current;
      if (element) {
        setTime(element.currentTime);
        setPaused(element.paused);
        if (clip && !element.paused && element.currentTime >= clip.end) {
          element.pause();
          element.currentTime = clip.end;
        }
      }
      request = requestAnimationFrame(read);
    };
    read();
    return () => cancelAnimationFrame(request);
  }, [clip]);

  // The browser may refuse to start a video the visitor did not click. The play button stays there for them.
  const start = () => void video.current?.play().catch(() => undefined);

  const seek = useCallback((to: number) => {
    setClip(null);
    if (video.current) {
      video.current.currentTime = to;
    }
  }, []);

  const play = useCallback((next: Clip) => {
    setClip(next);
    if (video.current) {
      video.current.currentTime = next.start;
      // The film is at the top of the page, and the clip's card may be a screen below it.
      window.scrollTo({ top: 0, behavior: 'smooth' });
      start();
    }
  }, []);

  // A clip that has reached its end plays again from its start.
  const toggle = useCallback(() => {
    const element = video.current;
    if (!element?.paused) {
      element?.pause();
      return;
    }
    if (clip && element.currentTime >= clip.end - 0.05) {
      element.currentTime = clip.start;
    }
    start();
  }, [clip]);

  return { video, time, paused, clip, seek, play, toggle };
}
