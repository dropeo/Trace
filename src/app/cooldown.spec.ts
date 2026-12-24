import { describe, expect, it } from 'vitest';
import { secondsLeft } from './cooldown';

describe('secondsLeft', () => {
  it('counts down and stops at zero', () => {
    expect(secondsLeft(1_000, 60_000, 1_000)).toBe(60);
    expect(secondsLeft(1_000, 60_000, 60_500)).toBe(1);
    expect(secondsLeft(1_000, 60_000, 61_000)).toBe(0);
  });

  it('never blocks for longer than the cooldown when the clock moved back', () => {
    expect(secondsLeft(9_000_000, 60_000, 0)).toBe(60);
  });

  it('ignores a broken saved value', () => {
    expect(secondsLeft(Number('abc'), 60_000)).toBe(0);
  });
});
