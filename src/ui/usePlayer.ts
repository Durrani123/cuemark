// The one player on the page. A clip plays from its start and stops at its end.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Clip } from '../clips/clips.ts';

export function usePlayer() {
  const video = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [clip, setClip] = useState<Clip | null>(null);

  // timeupdate comes four times a second, which would run a clip past its cut, so each drawn frame is read.
  useEffect(() => {
    let request = 0;
    const read = () => {
      const element = video.current;
      if (element) {
        setTime(element.currentTime);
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
      // The browser may refuse to start a video the visitor did not click. The controls stay there for them.
      video.current.play().catch(() => undefined);
    }
  }, []);

  return { video, time, clip, seek, play };
}
