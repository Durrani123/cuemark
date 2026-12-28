import { expect, test, vi } from 'vitest';
import { createClipStore } from './clips/clipStore.ts';
import type { Film } from './film/film.ts';
import { createTools } from './tools.ts';

const film: Film = {
  id: 'test', title: 'Test', url: '', file: null, duration: 100, width: 854, height: 356,
  lines: [{ start: 10, end: 12, text: 'One.' }, { start: 30, end: 33, text: 'Two.' }],
};

function bench(saved = new Map<string, string>()) {
  const storage = { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) };
  const clips = createClipStore(film, storage);
  const play = vi.fn();
  const exportClips = vi.fn(async () => ['one.mp4']);
  const tools = createTools({ clips, play, exportClips });
  const call = async (name: string, args = {}) => JSON.parse(await tools.callTool(name, args) as string);
  return { clips, play, exportClips, tools, call, saved };
}

test('every tool the model is offered has something behind it', async () => {
  const { tools } = bench();
  for (const { name } of await tools.listTools()) {
    await expect(tools.callTool(name, {}).catch((cause: Error) => cause.message)).resolves.not.toMatch('no tool named');
  }
  await expect(tools.callTool('constructor', {})).rejects.toThrow('no tool named');
});

test('read_script gives the lines of a range and the clips already marked', async () => {
  const { call, clips } = bench();
  clips.add([{ start: 9, end: 13, title: 'First' }]);
  const script = await call('read_script', { from: 20 });
  expect(script.lines).toEqual(['30 (0:30) to 33: Two.']);
  expect(script.clips).toMatchObject([{ id: 'c1', title: 'First', clock: '0:09 to 0:13' }]);
});

test('mark_clips tells the model where its cuts landed', async () => {
  const { call } = bench();
  const { marked } = await call('mark_clips', { clips: [{ title: 'A', start: 11, end: 31, why: '' }] });
  expect(marked).toMatchObject([{ start: 9.8, end: 33.2, seconds: 23.4 }]);
});

test('one bad clip in a call marks none of them', async () => {
  const { tools, clips } = bench();
  await expect(tools.callTool('mark_clips', { clips: [{ start: 1, end: 9 }, { start: 9, end: 1 }] })).rejects.toThrow();
  expect(clips.list()).toEqual([]);
});

test('a wrong id names the ones that exist', async () => {
  const { tools, clips } = bench();
  clips.add([{ start: 1, end: 9 }]);
  await expect(tools.callTool('play_clip', { id: 'c9' })).rejects.toThrow('The clips are: c1');
});

test('a model that reads no images is told to work from the script', async () => {
  const { tools } = bench();
  expect(await tools.callTool('look_at_frames', { times: [5] }, { images: false })).toMatch('reads no images');
  const blind = await tools.callTool('look_at_frames', { times: [5] }, { images: false });
  expect(blind).toMatch('12 (0:12) to 30 (0:30)');
});

test('clips survive a reload and ids are never given twice', () => {
  const { saved, clips } = bench();
  clips.add([{ start: 1, end: 9 }, { start: 40, end: 50 }]);
  clips.remove(['c1']);
  const again = bench(saved).clips;
  expect(again.list()).toMatchObject([{ id: 'c2', start: 40 }]);
  expect(again.add([{ start: 1, end: 9 }])[0]!.id).toBe('c3');
});
