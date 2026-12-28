// Still frames, decoded straight from the file. The player is never touched, so the AI can look at the end of the
// film while the visitor watches the start.

import { CanvasSink } from 'mediabunny';
import { openInput } from './film.ts';
import type { Film } from './film.ts';

export async function* framesAt(film: Film, times: number[], width: number) {
  using input = openInput(film);
  const track = await input.getPrimaryVideoTrack();
  if (!track) {
    return;
  }
  const sink = new CanvasSink(track, { width });
  let index = 0;
  for await (const frame of sink.canvasesAtTimestamps(times)) {
    const time = times[index]!;
    index += 1;
    if (frame) {
      yield { time, canvas: frame.canvas };
    }
  }
}

export async function jpegUrl(canvas: HTMLCanvasElement | OffscreenCanvas, quality = 0.75): Promise<string> {
  if (canvas instanceof HTMLCanvasElement) {
    return canvas.toDataURL('image/jpeg', quality);
  }
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
