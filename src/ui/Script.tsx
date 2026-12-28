// The script. Lines inside a clip are highlighted, and clicking one line, then shift clicking another,
// marks a clip by hand, so the page works before any AI is connected.

import { useEffect, useRef, useState } from 'react';
import type { Clip, ClipDraft } from '../clips/clips.ts';
import type { Line } from '../film/srt.ts';
import { timecode } from '../film/time.ts';

interface ScriptProps {
  lines: Line[];
  clips: Clip[];
  time: number;
  onSeek: (time: number) => void;
  onMark: (draft: ClipDraft) => void;
}

export function Script({ lines, clips, time, onSeek, onMark }: ScriptProps) {
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);
  const page = useRef<HTMLOListElement>(null);
  const current = lines.findLastIndex((line) => time >= line.start);

  // Only the script scrolls. scrollIntoView would move the whole page under the visitor.
  useEffect(() => {
    const row = page.current?.children[current] as HTMLElement | undefined;
    if (row && page.current && !page.current.matches(':hover, :focus-within')) {
      page.current.scrollTo({ top: row.offsetTop - page.current.clientHeight / 3, behavior: 'smooth' });
    }
  }, [current]);

  const [first, last] = range ? [Math.min(range.from, range.to), Math.max(range.from, range.to)] : [-1, -1];
  const mark = () => {
    onMark({ start: Math.max(0, lines[first]!.start - 0.2), end: lines[last]!.end + 0.2, title: lines[first]!.text });
    setRange(null);
  };

  if (lines.length === 0) {
    return (
      <section className="script" aria-label="Script">
        <h2>Script</h2>
        <p className="script-empty">No script for this film. Open the video together with its .srt file to see its
          lines here. The AI can still look at the frames.</p>
      </section>
    );
  }
  return (
    <section className="script" aria-label="Script">
      <h2>Script</h2>
      <ol ref={page}>
        {lines.map((line, index) => (
          <li key={line.start}>
            <button type="button" className="line" aria-current={index === current || undefined}
              data-marked={clips.some((clip) => line.end > clip.start && line.start < clip.end) || undefined}
              data-chosen={(index >= first && index <= last) || undefined}
              onClick={(event) => {
                if (event.shiftKey && range) {
                  setRange({ ...range, to: index });
                } else {
                  setRange({ from: index, to: index });
                  onSeek(line.start);
                }
              }}>
              <span className="line-time">{timecode(line.start)}</span>
              <span className="line-text">{line.text}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="script-foot">
        {range ? (
          <>
            <button type="button" className="cue" onClick={mark}>
              Mark {last > first ? `${last - first + 1} lines` : 'this line'}
            </button>
            <span>Shift click another line to extend</span>
          </>
        ) : <span>Click a line to jump there and mark it</span>}
      </div>
    </section>
  );
}
