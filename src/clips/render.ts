// Cuts a clip out of the film as an MP4, with WebCodecs, in the visitor's browser.

import { BufferTarget, Conversion, Mp4OutputFormat, Output } from 'mediabunny';
import { openInput } from '../film/film.ts';
import type { Film } from '../film/film.ts';
import { cropOf, linesOf } from './clips.ts';
import type { Clip } from './clips.ts';

const even = (pixels: number) => 2 * Math.round(pixels / 2);

// Vertical clips are made at the size phones play, and wide ones at the film's own size.
export function outputSize(film: Pick<Film, 'width' | 'height'>, clip: Pick<Clip, 'shape' | 'focus'>) {
  const crop = cropOf(film, clip);
  return clip.shape === 'vertical'
    ? { width: 720, height: even((720 * crop.height) / crop.width) }
    : { width: even(crop.width), height: even(crop.height) };
}

type Context = OffscreenCanvasRenderingContext2D;

export function wrap(text: string, fits: (row: string) => boolean): string[] {
  const rows: string[] = [];
  for (const word of text.split(' ')) {
    const longer = rows.length ? `${rows.at(-1)} ${word}` : word;
    if (rows.length && fits(longer)) {
      rows[rows.length - 1] = longer;
    } else {
      rows.push(word);
    }
  }
  return rows;
}

function drawCaption(context: Context, text: string, width: number, height: number, vertical: boolean) {
  const size = Math.round(vertical ? width * 0.066 : height * 0.066);
  context.font = `700 ${size}px "Schibsted Grotesk Variable", sans-serif`;
  context.textAlign = 'center';
  context.lineJoin = 'round';
  context.lineWidth = size * 0.22;
  context.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  context.fillStyle = '#fff';
  const rows = wrap(text, (row) => context.measureText(row).width < width * 0.86);
  const bottom = height * (vertical ? 0.8 : 0.93);
  rows.forEach((row, index) => {
    const y = bottom - (rows.length - 1 - index) * size * 1.2;
    context.strokeText(row, width / 2, y);
    context.fillText(row, width / 2, y);
  });
}

export interface RenderOptions {
  captions: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: number) => void;
}

export async function renderClip(film: Film, clip: Clip, options: RenderOptions): Promise<Blob> {
  options.signal?.throwIfAborted();
  using input = openInput(film);
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const { width, height } = outputSize(film, clip);
  const crop = cropOf(film, clip);
  const lines = linesOf(film.lines, clip);
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d')!;

  const conversion = await Conversion.init({
    input,
    output,
    trim: { start: clip.start, end: clip.end },
    video: {
      codec: 'avc',
      processedWidth: width,
      processedHeight: height,
      process(sample) {
        sample.draw(context, crop.left, crop.top, crop.width, crop.height, 0, 0, width, height);
        // The sample's time counts from the start of the clip, and the script's from the start of the film.
        const now = clip.start + sample.timestamp;
        const line = options.captions && lines.find((one) => now >= one.start && now < one.end);
        if (line) {
          drawCaption(context, line.text, width, height, clip.shape === 'vertical');
        }
        return canvas;
      },
    },
  });
  if (!conversion.isValid || conversion.discardedTracks.some(({ track }) => track.type === 'video')) {
    throw new Error('This browser cannot encode MP4 video. The latest Chrome, Edge and Safari can.');
  }
  conversion.onProgress = (progress) => options.onProgress?.(progress);
  const stop = () => void conversion.cancel();
  options.signal?.addEventListener('abort', stop, { once: true });
  try {
    await conversion.execute();
  } catch (cause) {
    options.signal?.throwIfAborted();
    throw cause;
  } finally {
    options.signal?.removeEventListener('abort', stop);
  }
  return new Blob([output.target.buffer!], { type: 'video/mp4' });
}

export const fileName = (clip: Clip) =>
  `${clip.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || clip.id}.mp4`;

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
