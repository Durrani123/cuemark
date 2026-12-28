// The renders in progress, one clip at a time, whoever asked for them.

import { useCallback, useState } from 'react';
import { download, fileName, renderClip } from '../clips/render.ts';
import type { Clip } from '../clips/clips.ts';
import type { Film } from '../film/film.ts';

export function useExports(film: Film) {
  const [progress, setProgress] = useState<Record<string, number>>({});

  const exportClips = useCallback(async (clips: Clip[], options: { captions: boolean; signal?: AbortSignal }) => {
    const names: string[] = [];
    try {
      for (const clip of clips) {
        const onProgress = (done: number) => setProgress((all) => ({ ...all, [clip.id]: done }));
        onProgress(0);
        download(await renderClip(film, clip, { ...options, onProgress }), fileName(clip));
        names.push(fileName(clip));
        setProgress(({ [clip.id]: _, ...rest }) => rest);
      }
    } finally {
      setProgress({});
    }
    return names;
  }, [film]);

  return { progress, exportClips };
}
