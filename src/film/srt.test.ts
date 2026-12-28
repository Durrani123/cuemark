import { expect, test } from 'vitest';
import { parseSrt } from './srt.ts';

test('reads times, joins rows and drops styling, with Windows line ends', () => {
  const source = '1\r\n00:00:23,000 --> 00:00:24,500\r\n<i>You\'re a jerk,</i>\r\nThom.\r\n\r\n2\r\n00:01:01.5 --> 00:01:03,000\r\nWhat?\r\n';
  expect(parseSrt(source)).toEqual([
    { start: 23, end: 24.5, text: 'You\'re a jerk, Thom.' },
    { start: 61.5, end: 63, text: 'What?' },
  ]);
});

test('skips a block with no times, no words or an end before its start', () => {
  expect(parseSrt('hello\n\n1\n00:00:01,000 --> 00:00:02,000\n\n\n2\n00:00:05,000 --> 00:00:04,000\nBack')).toEqual([]);
});
