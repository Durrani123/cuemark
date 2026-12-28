// The film on the bench: the sample that ships with the page, or a file the visitor opens from their own disk.

import { BlobSource, Input, MP4, MATROSKA, QTFF, UrlSource, WEBM } from 'mediabunny';
import { parseSrt } from './srt.ts';
import type { Line } from './srt.ts';

export interface Film {
  // Names the film in storage. A file from the visitor's disk has none, since the page cannot open it again.
  id: string | null;
  title: string;
  url: string;
  poster?: string;
  file: Blob | null;
  duration: number;
  width: number;
  height: number;
  lines: Line[];
}

const FORMATS = [MP4, QTFF, WEBM, MATROSKA];

export function openInput(film: Pick<Film, 'file' | 'url'>): Input {
  const source = film.file ? new BlobSource(film.file) : new UrlSource(new URL(film.url, document.baseURI));
  return new Input({ formats: FORMATS, source });
}

async function measure(film: Pick<Film, 'file' | 'url'>) {
  using input = openInput(film);
  const track = await input.getPrimaryVideoTrack();
  if (!track) {
    throw new Error('That file has no video in it.');
  }
  return { duration: await input.computeDuration(), width: track.displayWidth, height: track.displayHeight };
}

export async function openSample(): Promise<Film> {
  const film = { file: null, url: './film/tears-of-steel.mp4' };
  const [measured, srt] = await Promise.all([
    measure(film),
    fetch('./film/tears-of-steel.srt').then((answer) => answer.text()),
  ]);
  return {
    ...film, ...measured, id: 'tears-of-steel', title: 'Tears of Steel', poster: './film/tears-of-steel.jpg',
    lines: parseSrt(srt),
  };
}

export async function openFiles(files: File[]): Promise<Film> {
  const subtitles = files.find((file) => /\.srt$/i.test(file.name));
  const video = files.find((file) => file !== subtitles);
  if (!video) {
    throw new Error('Choose a video, with its .srt beside it if you have one.');
  }
  const measured = await measure({ file: video, url: '' }).catch((cause: unknown) => {
    throw new Error('This browser cannot read that video. MP4, MOV, WebM and MKV work.', { cause });
  });
  return {
    ...measured,
    id: null,
    title: video.name.replace(/\.[^.]+$/, ''),
    file: video,
    url: URL.createObjectURL(video),
    lines: subtitles ? parseSrt(await subtitles.text()) : [],
  };
}
