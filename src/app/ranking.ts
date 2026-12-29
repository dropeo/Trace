import { Component, DestroyRef, inject, output, signal } from '@angular/core';
import { Ranked, topUsers } from './github';
import { t } from './i18n';
import { write } from './storage';

const KEY = 'trace-ranking';
const EVERY = 5 * 60_000; // refreshed every 5 minutes while open; one search request each time
const FRESH = EVERY - 10_000; // timers are not exact: a list that is due must not pass for a fresh one

/** Top 100 accounts on GitHub; clicking one analyses it. */
@Component({
  selector: 'app-ranking',
  template: `
    <details class="card sec rank" (toggle)="toggled($event)">
      <summary>
        <h3 class="lbl">{{ t('secRanking') }}</h3><span class="hatch"></span>
        <span class="info" tabindex="0" [attr.aria-label]="t('rankingNote')" (click)="$event.preventDefault()">i<span class="tip" role="tooltip">{{ t('rankingNote') }}</span></span>
        <span class="tg" aria-hidden="true"></span>
      </summary>
      @if (failed() && !list().length) { <p class="muted note">{{ t('rankingFail') }}</p> }
      @if (at(); as when) { <p class="muted note">{{ t('rankingAt', { time: when }) }}</p> }
      <ol class="rank-list">
        @for (u of list(); track u.login; let i = $index) {
          <li>
            <button type="button" (click)="pick.emit(u.login)" [title]="t('analyseUser', { name: u.login })">
              <span class="pos">{{ i + 1 }}</span>
              @if (u.avatar) { <img [src]="u.avatar" alt="" width="22" height="22" loading="lazy" referrerpolicy="no-referrer" /> }
              <span class="ellipsis">{{ u.login }}</span>
              @if (u.org) { <span class="tag">org</span> }
            </button>
          </li>
        }
      </ol>
    </details>
  `,
})
export class Ranking {
  protected readonly t = t;
  readonly pick = output<string>();
  protected readonly list = signal<Ranked[]>([]);
  protected readonly at = signal('');
  protected readonly failed = signal(false);
  private timer?: ReturnType<typeof setInterval>;

  constructor() {
    const shown = () => !document.hidden && this.timer && this.load();
    document.addEventListener('visibilitychange', shown);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(this.timer);
      document.removeEventListener('visibilitychange', shown);
    });
  }

  protected toggled(e: Event) {
    clearInterval(this.timer);
    this.timer = undefined;
    if (!(e.target as HTMLDetailsElement).open) return;
    this.load();
    this.timer = setInterval(() => !document.hidden && this.load(), EVERY);
  }

  private async load() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { at: number; list: Ranked[] } | null;
      if (saved && Array.isArray(saved.list) && Date.now() - saved.at < FRESH) return this.set(saved.at, saved.list);
    } catch {
      /* a broken cache just means asking GitHub again */
    }
    const at = Date.now(); // when it was asked for: counted from the answer, the next refresh always came too early and was skipped
    try {
      const list = await topUsers();
      write('sessionStorage', KEY, JSON.stringify({ at, list })); // a full quota must not hide a list that arrived
      this.set(at, list);
    } catch {
      this.failed.set(true); // the search quota is shared with analyses; the next refresh tries again
    }
  }

  private set(at: number, list: Ranked[]) {
    this.failed.set(false);
    this.list.set(list);
    this.at.set(new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }));
  }
}
