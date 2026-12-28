// The clips on the bench. The visitor's buttons and the AI's tools change them through the same functions, so
// neither can do something the other cannot see.

import { cut } from './clips.ts';
import type { Clip, ClipDraft } from './clips.ts';
import type { Film } from '../film/film.ts';

export type ClipStore = ReturnType<typeof createClipStore>;

type Keep = Pick<Storage, 'getItem' | 'setItem'>;

function kept(storage: Keep, key: string | null, film: Film): Clip[] {
  try {
    const saved: unknown = JSON.parse((key && storage.getItem(key)) || '[]');
    // Each one is cut again, so a clip saved by an older version of the page is dropped instead of breaking it.
    return Array.isArray(saved) ? saved.map((clip: Clip) => cut(film, clip, String(clip.id))) : [];
  } catch {
    return [];
  }
}

export function createClipStore(film: Film, storage: Keep) {
  const key = film.id && `cuemark:${film.id}`;
  let clips = kept(storage, key, film);
  let next = Math.max(0, ...clips.map((clip) => Number(clip.id.slice(1)) || 0)) + 1;
  const listeners = new Set<() => void>();

  const change = (changed: Clip[]) => {
    clips = changed.sort((a, b) => a.start - b.start);
    try {
      if (key) {
        storage.setItem(key, JSON.stringify(clips));
      }
    } catch {
      // A full or blocked storage loses the clips on reload. The page itself goes on.
    }
    listeners.forEach((listener) => listener());
  };

  const get = (id: string): Clip => {
    const clip = clips.find((one) => one.id === id);
    if (!clip) {
      throw new RangeError(`There is no clip ${id}. The clips are: ${clips.map((one) => one.id).join(', ') || 'none'}.`);
    }
    return clip;
  };

  return {
    film,
    list: () => clips,
    get,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    add(drafts: ClipDraft[]): Clip[] {
      // All of them are cut before any is kept, so a bad one leaves the bench as it was.
      const added = drafts.map((draft, index) => cut(film, draft, `c${next + index}`));
      next += added.length;
      change([...clips, ...added]);
      return added;
    },
    edit(id: string, edits: Partial<ClipDraft>): Clip {
      const edited = cut(film, { ...get(id), ...edits }, id);
      change(clips.map((clip) => (clip.id === id ? edited : clip)));
      return edited;
    },
    remove(ids: string[]): Clip[] {
      const removed = ids.map(get);
      change(clips.filter((clip) => !ids.includes(clip.id)));
      return removed;
    },
  };
}
