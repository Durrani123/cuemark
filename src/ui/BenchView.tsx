// The editing bench for one film: picture and timeline, script, clips, and the AI beside them.

import { useMemo, useState, useSyncExternalStore } from 'react';
import { AiChatInline } from '@tensorpass/aiconnect-react';
import type { ApprovalPolicy, ToolCall } from '@tensorpass/aiconnect';
import { createClipStore } from '../clips/clipStore.ts';
import type { ClipDraft } from '../clips/clips.ts';
import type { Film } from '../film/film.ts';
import { createTools, systemFor, TOOL_LABELS } from '../tools.ts';
import { ClipCard } from './ClipCard.tsx';
import { Script } from './Script.tsx';
import { Stage } from './Stage.tsx';
import { Timeline } from './Timeline.tsx';
import { useExports } from './useExports.ts';
import { usePlayer } from './usePlayer.ts';
import { stillTime, useStills } from './useStills.ts';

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
  const { video, time, paused, clip: playing, seek, play, toggle } = usePlayer();
  const stills = useStills(film, clips);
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
  const shown = playing ? clips.find((clip) => clip.id === playing.id) : undefined;
  const named = (call: ToolCall) => (
    <ul className="approval-clips">
      {clips.filter((clip) => Array.isArray(call.arguments.ids) && call.arguments.ids.includes(clip.id))
        .map((clip) => <li key={clip.id}>{clip.title}</li>)}
    </ul>
  );

  return (
    <main className="bench">
      <Stage film={film} video={video} clip={shown} time={time} paused={paused} captions={captions} onToggle={toggle}
        onCaptions={setCaptions} onFocus={(focus) => shown && store.edit(shown.id, { focus })}>
        <Timeline film={film} clips={clips} time={time} playing={playing?.id ?? null} onSeek={seek} onPlay={play} />
      </Stage>

      <AiChatInline className="editor" title="Your editor" intro="Which moment do you want?"
        system={systemFor(film.title)} tools={tools} toolLabels={TOOL_LABELS} approval={APPROVAL}
        approvalDetails={named} suggestions={film.id ? SUGGESTIONS : SUGGESTIONS.slice(0, 1)}
        placeholder="Ask for a moment" credit />

      <section className="clips" aria-labelledby="clips-title">
        <h2 id="clips-title">Clips {clips.length > 0 ? <span className="count">{clips.length}</span> : null}</h2>
        {problem ? <p className="problem" role="alert">{problem}</p> : null}
        {clips.length === 0 ? (
          <div className="clips-empty">
            <span className="ghosts" aria-hidden="true"><i /><i /><i /></span>
            <p><b>Your clips land here.</b> Ask for a moment, or pick lines in the script and mark them yourself.</p>
          </div>
        ) : (
          <ol>
            {clips.map((clip) => (
              <ClipCard key={clip.id} film={film} clip={clip} still={stills[stillTime(clip)]}
                playing={playing?.id === clip.id} progress={progress[clip.id]} busy={busy} onPlay={() => play(clip)}
                onShape={(shape) => store.edit(clip.id, { shape })}
                onExport={() => void attempt(() => exportClips([clip], { captions }))}
                onRemove={() => store.remove([clip.id])} />
            ))}
          </ol>
        )}
      </section>

      <Script lines={film.lines} clips={clips} time={time} onSeek={seek}
        onMark={(draft: ClipDraft) => void attempt(() => play(store.add([draft])[0]!))} />
    </main>
  );
}
