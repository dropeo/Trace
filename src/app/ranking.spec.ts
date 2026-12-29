import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Ranking } from './ranking';

const MINUTE = 60_000;

describe('Ranking', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('asks again every 5 minutes, however long the answer takes', async () => {
    const ask = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 800));
      return new Response(JSON.stringify({ items: [] }));
    });
    vi.stubGlobal('fetch', ask);
    const ranking = TestBed.createComponent(Ranking).componentInstance as unknown as { toggled(e: unknown): void };
    ranking.toggled({ target: { open: true } });
    await vi.advanceTimersByTimeAsync(4 * MINUTE);
    expect(ask).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    expect(ask).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(ask).toHaveBeenCalledTimes(3);
    ranking.toggled({ target: { open: false } });
  });

  it('asks GitHub again when the saved list is damaged', async () => {
    sessionStorage.setItem('trace-ranking', JSON.stringify({ at: Date.now() }));
    const ask = vi.fn(async () => new Response(JSON.stringify({ items: [] })));
    vi.stubGlobal('fetch', ask);
    const ranking = TestBed.createComponent(Ranking).componentInstance as unknown as { toggled(e: unknown): void };
    ranking.toggled({ target: { open: true } });
    await vi.advanceTimersByTimeAsync(1000);
    expect(ask).toHaveBeenCalledTimes(1);
    ranking.toggled({ target: { open: false } });
  });
});
