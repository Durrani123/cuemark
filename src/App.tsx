// Opens a film, the sample or the visitor's own, and puts it on the bench.

import { useEffect, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { ConnectButton } from '@tensorpass/aiconnect-react';
import { openFiles, openSample } from './film/film.ts';
import type { Film } from './film/film.ts';
import { BenchView } from './ui/BenchView.tsx';
import { Icon } from './ui/Icon.tsx';

export function App() {
  const [film, setFilm] = useState<Film | null>(null);
  const [opening, setOpening] = useState(0);
  const [problem, setProblem] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  // Only the last film asked for is shown, however long an earlier one takes to open.
  const latest = useRef(0);

  const open = (opener: () => Promise<Film>) => {
    const turn = latest.current + 1;
    latest.current = turn;
    setProblem('');
    opener().then((opened) => {
      if (turn === latest.current) {
        setFilm(opened);
        setOpening(turn);
      }
    }).catch((cause: unknown) => {
      if (turn === latest.current) {
        setProblem(cause instanceof Error ? cause.message : String(cause));
      }
    });
  };
  const openOwn = (files: FileList | null) => {
    if (files?.length) {
      open(() => openFiles([...files]));
    }
  };
  const drop = (event: DragEvent) => {
    if (event.dataTransfer.files.length) {
      event.preventDefault();
      openOwn(event.dataTransfer.files);
    }
  };

  useEffect(() => open(openSample), []);
  useEffect(() => () => {
    if (film?.file) {
      URL.revokeObjectURL(film.url);
    }
  }, [film]);

  return (
    <div className="page" onDragOver={(event) => event.preventDefault()} onDrop={drop}>
      <header className="top">
        <h1><img src="./favicon.svg" alt="" width="30" height="30" />Cuemark</h1>
        <p className="reel">{film?.title ?? ''}</p>
        {film && !film.id ? <button type="button" onClick={() => open(openSample)}>Back to the sample</button> : null}
        {/* While free answers last the chat offers no sign in, so a visitor could not choose their own AI. */}
        <ConnectButton className="top-connect" />
        <button type="button" className="own" onClick={() => picker.current?.click()}>
          <Icon name="open" />Open your own film
        </button>
        <input ref={picker} type="file" multiple hidden accept="video/*,.mkv,.srt" aria-label="Your film"
          onChange={(event) => {
            openOwn(event.target.files);
            event.target.value = '';
          }} />
      </header>
      {problem ? <p className="problem" role="alert">{problem}</p> : null}
      {film ? <BenchView key={opening} film={film} /> : <p className="opening">{problem ? '' : 'Threading the film'}</p>}
      <footer className="foot">
        <p>The film stays in your browser. The AI you connect receives the script and the frames it asks to see.</p>
        <p>Sample: Tears of Steel, (CC) Blender Foundation, <a href="https://mango.blender.org">mango.blender.org</a></p>
      </footer>
    </div>
  );
}
