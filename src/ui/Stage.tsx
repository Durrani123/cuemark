// The picture, with the crop and the captions a clip is exported with, and the controls under it.

import { useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { cropOf, linesOf } from '../clips/clips.ts';
import type { Clip } from '../clips/clips.ts';
import type { Film } from '../film/film.ts';
import { timecode } from '../film/time.ts';
import { Icon } from './Icon.tsx';

interface StageProps {
  film: Film;
  video: RefObject<HTMLVideoElement | null>;
  // The clip that plays, as it is now.
  clip: Clip | undefined;
  time: number;
  paused: boolean;
  captions: boolean;
  onToggle: () => void;
  onCaptions: (on: boolean) => void;
  onFocus: (focus: number) => void;
  children: ReactNode;
}

export function Stage(
  { film, video, clip, time, paused, captions, onToggle, onCaptions, onFocus, children }: StageProps,
) {
  const screen = useRef<HTMLDivElement>(null);
  const [muted, setMuted] = useState(false);
  const crop = clip && cropOf(film, clip);
  const caption = captions && clip && linesOf(film.lines, { start: time, end: time + 0.01 })[0];
  const fullScreen = () => void (document.fullscreenElement
    ? document.exitFullscreen() : screen.current?.requestFullscreen())?.catch(() => undefined);

  return (
    <section className="stage" aria-label="Film">
      <div ref={screen} className="screen" style={{ '--aspect': film.width / film.height } as CSSProperties}>
        <video ref={video} src={film.url} poster={film.poster} muted={muted} playsInline preload="metadata"
          onClick={onToggle} />
        {clip && crop ? (
          <span className="crop" data-shape={clip.shape} aria-hidden="true" style={{
            left: `${(100 * crop.left) / film.width}%`, width: `${(100 * crop.width) / film.width}%`,
          }}>
            {caption ? <span className="caption">{caption.text}</span> : null}
          </span>
        ) : null}
        {paused && !clip && time === 0 ? (
          <button type="button" className="big-play" aria-label="Play the film" onClick={onToggle}>
            <Icon name="play" />
          </button>
        ) : null}
      </div>
      <div className="controls">
        <button type="button" className="round" aria-label={paused ? 'Play' : 'Pause'} onClick={onToggle}>
          <Icon name={paused ? 'play' : 'pause'} />
        </button>
        <span className="clock"><b>{timecode(time)}</b> / {timecode(film.duration)}</span>
        <span className="now">{clip?.title}</span>
        {clip?.shape === 'vertical' ? (
          <label className="aim">Crop
            <input type="range" min="0" max="1" step="0.01" value={clip.focus}
              onChange={(event) => onFocus(Number(event.target.value))} />
          </label>
        ) : null}
        <label className="switch">
          <input type="checkbox" checked={captions} onChange={(event) => onCaptions(event.target.checked)} />
          Captions
        </label>
        <button type="button" className="round" aria-label={muted ? 'Turn the sound on' : 'Mute'}
          onClick={() => setMuted(!muted)}>
          <Icon name={muted ? 'muted' : 'sound'} />
        </button>
        <button type="button" className="round" aria-label="Full screen" onClick={fullScreen}>
          <Icon name="full" />
        </button>
      </div>
      {children}
    </section>
  );
}
