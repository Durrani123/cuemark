// One clip: play it, turn it, export it, drop it.

import type { Clip } from '../clips/clips.ts';
import { timecode } from '../film/time.ts';

interface ClipCardProps {
  clip: Clip;
  playing: boolean;
  progress: number | undefined;
  busy: boolean;
  onPlay: () => void;
  onShape: () => void;
  onFocus: (focus: number) => void;
  onExport: () => void;
  onRemove: () => void;
}

export function ClipCard(
  { clip, playing, progress, busy, onPlay, onShape, onFocus, onExport, onRemove }: ClipCardProps,
) {
  const rendering = progress !== undefined;
  return (
    <li className="clip" data-playing={playing || undefined}>
      <button type="button" className="clip-main" onClick={onPlay} aria-label={`Play ${clip.title}`}>
        <strong>{clip.title}</strong>
        <span className="clip-time">{timecode(clip.start)} to {timecode(clip.end)}
          <i>{Math.round(clip.end - clip.start)}s</i></span>
        {clip.why ? <span className="clip-why">{clip.why}</span> : null}
      </button>
      <div className="clip-actions">
        <button type="button" onClick={onShape} aria-pressed={clip.shape === 'vertical'}>
          <span className={`shape ${clip.shape}`} aria-hidden="true" />{clip.shape === 'vertical' ? 'Vertical' : 'Wide'}
        </button>
        <button type="button" onClick={onExport} disabled={busy}>
          {rendering ? `Rendering ${Math.round(progress * 100)}%` : 'Export MP4'}
        </button>
        <button type="button" onClick={onRemove} disabled={rendering} aria-label={`Remove ${clip.title}`}>Remove</button>
      </div>
      {playing && clip.shape === 'vertical' ? (
        <label className="clip-crop">Crop
          <input type="range" min="0" max="1" step="0.01" value={clip.focus} disabled={rendering}
            onChange={(event) => onFocus(Number(event.target.value))} />
        </label>
      ) : null}
      {rendering ? <span className="clip-progress" style={{ transform: `scaleX(${progress})` }} /> : null}
    </li>
  );
}
