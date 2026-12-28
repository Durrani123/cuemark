// Seconds, as people read them.

export function timecode(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  return `${minutes}:${String(whole % 60).padStart(2, '0')}`;
}

// One decimal is a fifth of a syllable, close enough for a cut and short enough for a model to read.
export const tenths = (seconds: number): number => Math.round(seconds * 10) / 10;
