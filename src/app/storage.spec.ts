import { afterEach, describe, expect, it, vi } from 'vitest';
import { read, write } from './storage';

describe('storage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads back what it wrote', () => {
    write('localStorage', 'k', 'v');
    expect(read('localStorage', 'k')).toBe('v');
  });

  it('survives a browser that blocks storage', () => {
    const blocked = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(blocked);
    expect(read('localStorage', 'k')).toBeNull();
    expect(() => write('localStorage', 'k', 'v')).not.toThrow();
  });
});
