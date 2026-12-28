// What a clip is, and the one rule every cut follows: a clip never starts or ends inside a spoken line.

import { tenths } from '../film/time.ts';
import type { Film } from '../film/film.ts';
import type { Line } from '../film/srt.ts';

export type Shape = 'wide' | 'vertical';

export interface Clip {
  id: string;
  title: string;
  start: number;
  end: number;
  shape: Shape;
  // Where the vertical crop looks, from 0 at the left edge of the frame to 1 at the right.
  focus: number;
  why: string;
}

export type ClipDraft = Pick<Clip, 'start' | 'end'> & Partial<Omit<Clip, 'id' | 'start' | 'end'>>;

export const SHORTEST = 1;
export const LONGEST = 90;

// A breath on each side of a line, so its first and last sounds are whole.
const BREATH = 0.2;

type Bench = Pick<Film, 'duration' | 'lines'>;

const inside = (lines: Line[], time: number) => lines.find((line) => time > line.start && time < line.end);

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

// Moves a cut that falls inside a line out to the edge of that line.
export function snap({ duration, lines }: Bench, start: number, end: number): { start: number; end: number } {
  const first = inside(lines, start);
  const last = inside(lines, end);
  return {
    start: tenths(clamp(first ? first.start - BREATH : start, 0, duration)),
    end: tenths(clamp(last ? last.end + BREATH : end, 0, duration)),
  };
}

// The clip a draft makes, or an error whose words say what to change. Both the AI and the visitor read them.
export function cut(film: Bench, draft: ClipDraft, id: string): Clip {
  if (!Number.isFinite(draft.start) || !Number.isFinite(draft.end)) {
    throw new RangeError('A clip needs a start and an end in seconds.');
  }
  if (draft.end <= draft.start) {
    throw new RangeError(`A clip ends after it starts, and this one runs from ${draft.start} to ${draft.end}.`);
  }
  if (draft.start >= film.duration) {
    throw new RangeError(`The film ends at ${tenths(film.duration)} seconds.`);
  }
  const times = snap(film, draft.start, draft.end);
  const length = tenths(times.end - times.start);
  if (length < SHORTEST || length > LONGEST) {
    throw new RangeError(`A clip lasts ${SHORTEST} to ${LONGEST} seconds, and this one lasts ${length}.`);
  }
  return {
    id,
    ...times,
    title: draft.title?.trim() || 'Untitled clip',
    shape: draft.shape ?? 'wide',
    focus: clamp(draft.focus ?? 0.5, 0, 1),
    why: draft.why?.trim() ?? '',
  };
}

export const linesOf = (lines: Line[], { start, end }: Pick<Clip, 'start' | 'end'>): Line[] =>
  lines.filter((line) => line.end > start && line.start < end);

// Where nobody speaks for long enough to cut a clip from.
export function quietStretches({ duration, lines }: Bench, shortest = 8): Pick<Clip, 'start' | 'end'>[] {
  const starts = [0, ...lines.map((line) => line.end)];
  const ends = [...lines.map((line) => line.start), duration];
  return starts.map((start, index) => ({ start, end: ends[index]! }))
    .filter(({ start, end }) => end - start >= shortest);
}

// The part of the frame a clip keeps, in pixels of the film. Encoders take even sizes.
export function cropOf({ width, height }: Pick<Film, 'width' | 'height'>, clip: Pick<Clip, 'shape' | 'focus'>) {
  if (clip.shape === 'wide') {
    return { left: 0, top: 0, width, height };
  }
  const kept = Math.min(width, 2 * Math.round((height * 9) / 32));
  return { left: Math.round(clamp(clip.focus * width - kept / 2, 0, width - kept)), top: 0, width: kept, height };
}
