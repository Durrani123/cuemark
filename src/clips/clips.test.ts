import { expect, test } from 'vitest';
import { cropOf, cut, snap } from './clips.ts';

const film = {
  duration: 100,
  lines: [{ start: 10, end: 12, text: 'One.' }, { start: 12, end: 15, text: 'Two.' }, { start: 99, end: 100, text: 'End.' }],
};

test('a cut inside a line moves out to the edge of the line, with a breath', () => {
  expect(snap(film, 11, 13)).toEqual({ start: 9.8, end: 15.2 });
});

test('a cut between lines stays where it is', () => {
  expect(snap(film, 5, 20)).toEqual({ start: 5, end: 20 });
  expect(snap(film, 10, 12)).toEqual({ start: 10, end: 12 });
});

test('a cut never leaves the film', () => {
  expect(snap(film, 90, 99.5)).toEqual({ start: 90, end: 100 });
  expect(cut(film, { start: 90, end: 400 }, 'c1').end).toBe(100);
});

test('refuses a clip that is backwards, too short, too long, past the end or not a number', () => {
  expect(() => cut(film, { start: 20, end: 18 }, 'c1')).toThrow('ends after it starts');
  expect(() => cut(film, { start: 20, end: 20.3 }, 'c1')).toThrow('lasts 1 to 90');
  expect(() => cut(film, { start: 0, end: 95 }, 'c1')).toThrow('lasts 1 to 90');
  expect(() => cut(film, { start: 200, end: 210 }, 'c1')).toThrow('film ends at 100');
  expect(() => cut(film, { start: '5' as unknown as number, end: 10 }, 'c1')).toThrow('in seconds');
});

test('a vertical crop keeps 9:16 around its focus and stays inside the frame', () => {
  const size = { width: 854, height: 356 };
  expect(cropOf(size, { shape: 'vertical', focus: 0.5 })).toEqual({ left: 327, top: 0, width: 200, height: 356 });
  expect(cropOf(size, { shape: 'vertical', focus: 0 }).left).toBe(0);
  expect(cropOf(size, { shape: 'vertical', focus: 1 }).left).toBe(654);
  expect(cropOf(size, { shape: 'wide', focus: 0 })).toEqual({ left: 0, top: 0, width: 854, height: 356 });
});
