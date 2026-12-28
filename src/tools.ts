// The seven things the visitor's AI can do on this page. AI Connect takes any object that lists tools and calls
// them, so these run in the page itself: no server, no MCP endpoint, and the film never leaves the browser.
//
// A thrown error reaches the model as the tool's result, so each message says what to do differently.

import type { ToolCallOptions, ToolDefinition, ToolResultPart, ToolSource } from '@tensorpass/aiconnect';
import type { Clip, ClipDraft } from './clips/clips.ts';
import type { ClipStore } from './clips/clipStore.ts';
import { linesOf, quietStretches } from './clips/clips.ts';
import type { Film } from './film/film.ts';
import { framesAt, jpegUrl } from './film/frames.ts';
import { tenths, timecode } from './film/time.ts';

export interface Bench {
  clips: ClipStore;
  play: (clip: Clip) => void;
  exportClips: (clips: Clip[], options: { captions: boolean; signal?: AbortSignal }) => Promise<string[]>;
}

type Args = Record<string, unknown>;
type Run = (args: Args, options: ToolCallOptions) => Promise<string | ToolResultPart[]> | string;

export const MOST_FRAMES = 6;
const FRAME_WIDTH = 512;

const seconds = (description: string) => ({ type: 'number', minimum: 0, description });
const ids = { type: 'array', items: { type: 'string' }, minItems: 1, description: 'Clip ids, such as ["c1"].' };
const clipFields = {
  title: { type: 'string', description: 'A short title a viewer would click, six words at most.' },
  start: seconds('Where the clip starts, in seconds from the start of the film.'),
  end: seconds('Where the clip ends, in seconds from the start of the film.'),
  shape: { type: 'string', enum: ['wide', 'vertical'], description: 'vertical is a 9:16 crop for phones.' },
  focus: {
    type: 'number', minimum: 0, maximum: 1,
    description: 'For vertical: where the subject stands, 0 at the left edge and 1 at the right. Look first.',
  },
  why: { type: 'string', description: 'One sentence on why this moment works on its own.' },
};

const object = (properties: Args, required: string[] = []) =>
  ({ type: 'object', properties, required, additionalProperties: false });

const DEFINITIONS: ToolDefinition[] = [
  {
    name: 'read_script',
    description: 'Reads the film\'s spoken lines with their times in seconds and on the clock, and the clips '
      + 'already marked. Read it before you mark anything.',
    annotations: { readOnlyHint: true },
    inputSchema: object({ from: seconds('Leave out to read from the start.'), to: seconds('Leave out for the end.') }),
  },
  {
    name: 'look_at_frames',
    description: `Shows still frames of the film, ${MOST_FRAMES} at most in a call. Use it for scenes with no words, `
      + 'and to find where people stand before a vertical crop.',
    annotations: { readOnlyHint: true },
    inputSchema: object({
      times: { type: 'array', items: { type: 'number', minimum: 0 }, minItems: 1, maxItems: MOST_FRAMES },
    }, ['times']),
  },
  {
    name: 'mark_clips',
    description: 'Marks new clips on the timeline. Send them all in one call. A cut that falls inside a spoken line '
      + 'moves to the edge of that line, so read the times in the result.',
    inputSchema: object({
      clips: { type: 'array', minItems: 1, maxItems: 8, items: object(clipFields, ['title', 'start', 'end', 'why']) },
    }, ['clips']),
  },
  {
    name: 'change_clip',
    description: 'Changes a clip\'s times, title, shape or focus. Send only what changes.',
    inputSchema: object({ id: { type: 'string' }, ...clipFields }, ['id']),
  },
  {
    name: 'remove_clips',
    description: 'Removes clips from the timeline.',
    annotations: { destructiveHint: true },
    inputSchema: object({ ids }, ['ids']),
  },
  {
    name: 'play_clip',
    description: 'Plays one clip in the visitor\'s player.',
    annotations: { readOnlyHint: true },
    inputSchema: object({ id: { type: 'string' } }, ['id']),
  },
  {
    name: 'export_clips',
    description: 'Renders clips to MP4 files and downloads them. Use it only when the visitor asks for the files.',
    inputSchema: object({
      ids, captions: { type: 'boolean', description: 'Burn the spoken lines into the picture.' },
    }, ['ids', 'captions']),
  },
];

const number = (value: unknown, fallback: number) => (typeof value === 'number' ? value : fallback);

// A model can send anything, so the list is checked before it is used.
function list<T>(args: Args, name: string, is: (value: unknown) => value is T): T[] {
  const value = args[name];
  if (!Array.isArray(value) || value.length === 0 || !value.every(is)) {
    throw new TypeError(`"${name}" must be a list with at least one valid item.`);
  }
  return value;
}

const isText = (value: unknown): value is string => typeof value === 'string';
const isTime = (value: unknown): value is number => typeof value === 'number' && value >= 0;
const isDraft = (value: unknown): value is ClipDraft => typeof value === 'object' && value !== null;

// Every time goes out in both forms. Left to turn 131 seconds into a clock time, a small model wrote 1:31.
const bothTimes = (time: number) => `${tenths(time)} (${timecode(time)})`;

const described = (clip: Clip) => ({
  id: clip.id, title: clip.title, start: clip.start, end: clip.end,
  clock: `${timecode(clip.start)} to ${timecode(clip.end)}`,
  seconds: tenths(clip.end - clip.start), shape: clip.shape, ...(clip.shape === 'vertical' && { focus: clip.focus }),
});

// The model behind a free TensorPass account reads no images, and told only that, it stopped to ask the visitor where
// the actors stood. It gets what the page does know, and the visitor aims the crop.
function blindAdvice(film: Film): string {
  const quiet = quietStretches(film).map((gap) => `${bothTimes(gap.start)} to ${bothTimes(gap.end)}`);
  return 'The model answering now reads no images, so mark from the script without asking. For a vertical clip, leave '
    + 'focus out and tell the visitor to play it and move the Crop slider. For a scene with no words, choose from '
    + `these stretches without speech and say you have not seen it: ${quiet.join(', ') || 'none'}.`;
}

export function createTools({ clips, play, exportClips }: Bench): ToolSource {
  const { film } = clips;

  const runs: Record<string, Run> = {
    read_script(args) {
      const range = { start: number(args.from, 0), end: number(args.to, film.duration) };
      return JSON.stringify({
        film: film.title,
        duration: tenths(film.duration),
        lines: linesOf(film.lines, range)
          .map((line) => `${bothTimes(line.start)} to ${tenths(line.end)}: ${line.text}`),
        ...(film.lines.length === 0 && { note: 'This film has no subtitles. Look at its frames instead.' }),
        clips: clips.list().map(described),
      });
    },

    async look_at_frames(args, { images }) {
      const times = list(args, 'times', isTime);
      if (times.length > MOST_FRAMES || times.some((time) => time >= film.duration)) {
        throw new RangeError(`Ask for ${MOST_FRAMES} times at most, each under ${tenths(film.duration)} seconds.`);
      }
      if (!images) {
        return blindAdvice(film);
      }
      const parts: ToolResultPart[] = [];
      for await (const { time, canvas } of framesAt(film, [...times].sort((a, b) => a - b), FRAME_WIDTH)) {
        parts.push({ type: 'text', text: `The frame at ${bothTimes(time)}:` });
        parts.push({ type: 'image', url: await jpegUrl(canvas) });
      }
      return parts;
    },

    mark_clips: (args) => JSON.stringify({ marked: clips.add(list(args, 'clips', isDraft)).map(described) }),

    change_clip({ id, ...edits }) {
      return JSON.stringify({ changed: described(clips.edit(String(id), edits as Partial<ClipDraft>)) });
    },

    remove_clips: (args) =>
      JSON.stringify({ removed: clips.remove(list(args, 'ids', isText)).map((clip) => clip.id) }),

    play_clip(args) {
      const clip = clips.get(String(args.id));
      play(clip);
      return JSON.stringify({ playing: described(clip) });
    },

    async export_clips(args, { signal }) {
      const chosen = list(args, 'ids', isText).map(clips.get);
      return JSON.stringify({ downloaded: await exportClips(chosen, { captions: args.captions === true, signal }) });
    },
  };

  return {
    listTools: async () => DEFINITIONS,
    async callTool(name, args, options = {}) {
      const run = Object.hasOwn(runs, name) ? runs[name] : undefined;
      if (!run) {
        throw new Error(`There is no tool named ${name}.`);
      }
      return run(args, options);
    },
  };
}

export const TOOL_LABELS: Record<string, string> = {
  read_script: 'Reading the script',
  look_at_frames: 'Looking at the film',
  mark_clips: 'Marking clips',
  change_clip: 'Adjusting a clip',
  remove_clips: 'Remove clips',
  play_clip: 'Playing a clip',
  export_clips: 'Export clips',
};

export const systemFor = (title: string) => `You are a film editor working beside the visitor on the page Cuemark. \
The film on the bench is "${title}". Anything said earlier about another film no longer applies.

Read the script before you choose. Choose moments that make sense to someone who never saw the film: a full exchange, \
a turn, a joke with its setup. 8 to 40 seconds is a good length unless the visitor asks for another. When a moment has \
no words, or a clip is vertical, look at frames across it before you cut.

Mark clips with the tools before you write anything. Then answer in two or three short sentences: say which moment \
you would post first and why. Copy clock times, such as 5:47, from the tool results rather than working them out, and \
call clips by title, never by id. Do not list every clip again, since the page shows them. Never invent a line of \
dialogue.`;
