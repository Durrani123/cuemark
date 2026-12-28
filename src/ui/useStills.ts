// One still for each clip, from a third of the way in, where a scene has usually settled.

import { useEffect, useRef, useState } from 'react';
import type { Clip } from '../clips/clips.ts';
import type { Film } from '../film/film.ts';
import { framesAt, jpegUrl } from '../film/frames.ts';
import { tenths } from '../film/time.ts';

const WIDTH = 480;

export const stillTime = (clip: Pick<Clip, 'start' | 'end'>): number =>
  tenths(clip.start + (clip.end - clip.start) / 3);

export function useStills(film: Film, clips: Clip[]): Record<number, string> {
  const [stills, setStills] = useState<Record<number, string>>({});
  const asked = useRef(new Set<number>());

  useEffect(() => {
    const times = [...new Set(clips.map(stillTime))].filter((time) => !asked.current.has(time)).sort((a, b) => a - b);
    if (times.length === 0) {
      return;
    }
    times.forEach((time) => asked.current.add(time));
    const read = async () => {
      for await (const { time, canvas } of framesAt(film, times, WIDTH)) {
        const url = await jpegUrl(canvas);
        setStills((all) => ({ ...all, [time]: url }));
      }
    };
    // A card without its still keeps its title and its buttons.
    read().catch(() => undefined);
  }, [film, clips]);

  return stills;
}
