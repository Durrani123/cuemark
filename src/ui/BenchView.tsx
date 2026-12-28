// The editing bench for one film: picture and timeline, script, clips, and the AI beside them.

import { useMemo, useState, useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';
import { AiChatInline } from '@tensorpass/aiconnect-react';
import type { ApprovalPolicy, ToolCall } from '@tensorpass/aiconnect';
import { createClipStore } from '../clips/clipStore.ts';
import { cropOf, linesOf } from '../clips/clips.ts';
import type { ClipDraft } from '../clips/clips.ts';
import type { Film } from '../film/film.ts';
import { createTools, systemFor, TOOL_LABELS } from '../tools.ts';
import { ClipCard } from './ClipCard.tsx';
import { Script } from './Script.tsx';
import { Timeline } from './Timeline.tsx';
import { useExports } from './useExports.ts';
import { usePlayer } from './usePlayer.ts';

// Marking and trimming are undone with a click, so they run at once. Dropping work and saving files to the visitor's
// disk wait for their yes. The three that only read or play are allowed by name: AI Connect lets the model contradict a
// read only label, and a small model did, which put an approval card in front of reading the script.
const APPROVAL: ApprovalPolicy = {
  mode: 'trust',
  rules: [
    { tool: 'remove_clips', effect: 'ask' },
    { tool: 'export_clips', effect: 'ask' },
    { tool: /^(read_script|look_at_frames|play_clip)$/, effect: 'allow' },
  ],
};

const SUGGESTIONS = [
  'Find the three best moments for social',
  'Cut the opening breakup as a vertical clip',
  'Is there a good shot with no dialogue?',
];

export function BenchView({ film }: { film: Film }) {
  const store = useMemo(() => createClipStore(film, localStorage), [film]);
  const clips = useSyncExternalStore(store.subscribe, store.list);
  const { video, time, clip: playing, seek, play } = usePlayer();
  const { progress, exportClips } = useExports(film);
  const [captions, setCaptions] = useState(true);
  const [problem, setProblem] = useState('');
  const tools = useMemo(() => createTools({ clips: store, play, exportClips }), [store, play, exportClips]);

  const attempt = async (action: () => unknown) => {
    setProblem('');
    try {
      await action();
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : String(cause));
    }
  };
  const busy = Object.keys(progress).length > 0;
  // The clip as it is now, since it may have been trimmed or turned after it started to play.
  const shown = playing && clips.find((clip) => clip.id === playing.id);
  const crop = shown ? cropOf(film, shown) : null;
  const caption = captions && shown && linesOf(film.lines, { start: time, end: time + 0.01 })[0];
  const named = (call: ToolCall) => (
    <ul className="approval-clips">
      {clips.filter((clip) => Array.isArray(call.arguments.ids) && call.arguments.ids.includes(clip.id))
        .map((clip) => <li key={clip.id}>{clip.title}</li>)}
    </ul>
  );

  return (
    <main className="bench">
      <div className="picture">
        <div className="screen" style={{ '--aspect': film.width / film.height } as CSSProperties}>
          <video ref={video} src={film.url} poster={film.poster} controls playsInline preload="metadata" />
          {shown && crop ? (
            <span className="crop" data-shape={shown.shape} aria-hidden="true" style={{
              left: `${(100 * crop.left) / film.width}%`, width: `${(100 * crop.width) / film.width}%`,
            }}>
              {caption ? <span className="caption">{caption.text}</span> : null}
            </span>
          ) : null}
        </div>
        <Timeline film={film} clips={clips} time={time} playing={playing?.id ?? null} onSeek={seek} onPlay={play} />
      </div>

      <Script lines={film.lines} clips={clips} time={time} onSeek={seek}
        onMark={(draft: ClipDraft) => void attempt(() => play(store.add([draft])[0]!))} />

      <section className="clips" aria-labelledby="clips-title">
        <header>
          <h2 id="clips-title">Clips</h2>
          <label><input type="checkbox" checked={captions} onChange={(event) => setCaptions(event.target.checked)} />
            Captions</label>
        </header>
        {problem ? <p className="problem" role="alert">{problem}</p> : null}
        {clips.length === 0 ? (
          <p className="clips-empty">Nothing marked yet. Ask for a moment, or click a line of the script and mark it.</p>
        ) : (
          <ol>
            {clips.map((clip) => (
              <ClipCard key={clip.id} clip={clip} playing={playing?.id === clip.id} progress={progress[clip.id]}
                busy={busy} onPlay={() => play(clip)}
                onShape={() => store.edit(clip.id, { shape: clip.shape === 'wide' ? 'vertical' : 'wide' })}
                onFocus={(focus) => store.edit(clip.id, { focus })}
                onExport={() => void attempt(() => exportClips([clip], { captions }))}
                onRemove={() => store.remove([clip.id])} />
            ))}
          </ol>
        )}
      </section>

      <AiChatInline className="editor" title="Editor" intro="What should we cut?" system={systemFor(film.title)}
        tools={tools} toolLabels={TOOL_LABELS} approval={APPROVAL} approvalDetails={named}
        suggestions={film.id ? SUGGESTIONS : SUGGESTIONS.slice(0, 1)} placeholder="Ask for a moment" credit />
    </main>
  );
}
