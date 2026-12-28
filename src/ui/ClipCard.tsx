// One clip: see it, play it, turn it, export it, drop it.

import type { CSSProperties } from 'react';
import { cropOf } from '../clips/clips.ts';
import type { Clip, Shape } from '../clips/clips.ts';
import type { Film } from '../film/film.ts';
import { timecode } from '../film/time.ts';
import { Icon } from './Icon.tsx';

interface ClipCardProps {
  film: Film;
  clip: Clip;
  still: string | undefined;
  playing: boolean;
  progress: number | undefined;
  busy: boolean;
  onPlay: () => void;
  onShape: (shape: Shape) => void;
  onExport: () => void;
  onRemove: () => void;
}

const SHAPES: [Shape, string][] = [['wide', 'Wide'], ['vertical', '9:16']];

export function ClipCard(
  { film, clip, still, playing, progress, busy, onPlay, onShape, onExport, onRemove }: ClipCardProps,
) {
  const rendering = progress !== undefined;
  const crop = cropOf(film, clip);
  const spare = film.width - crop.width;
  const picture = {
    aspectRatio: `${crop.width} / ${crop.height}`,
    backgroundImage: still && `url(${still})`,
    backgroundPosition: `${spare ? (100 * crop.left) / spare : 50}% 50%`,
  } as CSSProperties;
  return (
    <li className="clip" data-playing={playing || undefined}>
      <button type="button" className="clip-main" onClick={onPlay} aria-label={`Play ${clip.title}`}>
        <span className="clip-window">
          <span className="clip-still" data-shape={clip.shape} style={picture} />
          <span className="clip-play"><Icon name="play" /></span>
          <span className="clip-length">{Math.round(clip.end - clip.start)}s</span>
        </span>
        <strong>{clip.title}</strong>
        <span className="clip-time">{timecode(clip.start)} to {timecode(clip.end)}</span>
        {clip.why ? <span className="clip-why">{clip.why}</span> : null}
      </button>
      <div className="clip-actions">
        <span className="shapes" role="group" aria-label="Shape">
          {SHAPES.map(([shape, name]) => (
            <button key={shape} type="button" aria-pressed={clip.shape === shape} disabled={rendering}
              onClick={() => onShape(shape)}>{name}</button>
          ))}
        </span>
        <button type="button" className="save" onClick={onExport} disabled={busy}
          style={{ '--done': `${100 * (progress ?? 0)}%` } as CSSProperties}>
          {rendering ? `Rendering ${Math.round(progress * 100)}%` : <><Icon name="save" />Export MP4</>}
        </button>
      </div>
      <button type="button" className="clip-remove" onClick={onRemove} disabled={rendering}
        aria-label={`Remove ${clip.title}`} title="Remove"><Icon name="remove" /></button>
    </li>
  );
}
