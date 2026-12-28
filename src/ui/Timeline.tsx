// The film as a strip of its own frames, with the clips marked on it in yellow.

import { useEffect, useRef } from 'react';
import type { Clip } from '../clips/clips.ts';
import type { Film } from '../film/film.ts';
import { framesAt } from '../film/frames.ts';
import { timecode } from '../film/time.ts';

const FRAMES = 18;

function useStrip(film: Film) {
  const strip = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = strip.current?.getContext('2d');
    if (!context) {
      return undefined;
    }
    let left = false;
    const { width, height } = context.canvas;
    const cell = width / FRAMES;
    const times = Array.from({ length: FRAMES }, (_, index) => ((index + 0.5) * film.duration) / FRAMES);
    const draw = async () => {
      let index = 0;
      for await (const { canvas } of framesAt(film, times, 240)) {
        if (left) {
          return;
        }
        // Each cell shows the middle of its frame, cropped to the cell.
        const kept = Math.min(canvas.width, (canvas.height * cell) / height);
        context.drawImage(canvas, (canvas.width - kept) / 2, 0, kept, canvas.height, index * cell, 0, cell, height);
        index += 1;
      }
    };
    // The strip is decoration. Without it the marks and the seeking still work.
    draw().catch(() => undefined);
    return () => {
      left = true;
    };
  }, [film]);
  return strip;
}

interface TimelineProps {
  film: Film;
  clips: Clip[];
  time: number;
  playing: string | null;
  onSeek: (time: number) => void;
  onPlay: (clip: Clip) => void;
}

export function Timeline({ film, clips, time, playing, onSeek, onPlay }: TimelineProps) {
  const strip = useStrip(film);
  const at = (seconds: number) => `${(100 * seconds) / film.duration}%`;
  return (
    <div className="timeline">
      <div className="strip">
        <canvas ref={strip} width={1800} height={112} aria-hidden="true" />
        <input type="range" className="scrub" aria-label="Position in the film" min={0} max={film.duration} step={0.1}
          value={time} aria-valuetext={timecode(time)} onChange={(event) => onSeek(Number(event.target.value))} />
        <span className="playhead" style={{ left: at(time) }} aria-hidden="true" />
      </div>
      <div className="marks">
        {clips.map((clip) => (
          <button key={clip.id} type="button" className="mark" data-playing={playing === clip.id || undefined}
            style={{ left: at(clip.start), width: at(clip.end - clip.start) }} title={clip.title}
            aria-label={`Play ${clip.title}, ${timecode(clip.start)} to ${timecode(clip.end)}`}
            onClick={() => onPlay(clip)} />
        ))}
      </div>
    </div>
  );
}
