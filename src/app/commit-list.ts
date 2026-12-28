import { Component, computed, input, output, signal } from '@angular/core';
import { firstLine } from './analysis';
import { Commit } from './github';
import { fmt, t } from './i18n';

/** Commits in a scrolling box, newest first; each can open its changed files. */
@Component({
  selector: 'app-commit-list',
  template: `
    <ul class="commits" [class.scroll]="scroll()">
      @for (c of shown(); track id(c)) {
        <li>
          <div class="c-head">
            <span class="dot" [style.background]="colors().get(c.author) ?? '#8b8b93'"></span>
            <strong>{{ c.author }}</strong>
            <time class="muted" [attr.datetime]="c.date.toISOString()">{{ fmt(c.date, timeOnly() ? 'time' : 'dateTime') }}</time>
            @if (showRepo()) { <span class="tag">{{ c.repo }}</span> }
          </div>
          <p class="c-msg">
            @if (safeUrl(c.url)) {
              <a [href]="c.url" target="_blank" rel="noopener noreferrer">{{ firstLine(c.message) }}</a>
            } @else {
              {{ firstLine(c.message) }}
            }
          </p>
          @if (c.files) {
            <button class="link" (click)="toggle(c)" [attr.aria-expanded]="open() === id(c)">
              {{ c.files.length }} {{ c.files.length === 1 ? t('file') : t('filesN') }}
              · <span class="add">+{{ sum(c, 'additions') }}</span> <span class="del">−{{ sum(c, 'deletions') }}</span>
            </button>
            @if (open() === id(c)) {
              <ul class="files">
                @for (f of c.files; track f.path) {
                  <li><code>{{ f.path }}</code> <span class="add">+{{ f.additions }}</span> <span class="del">−{{ f.deletions }}</span></li>
                }
              </ul>
            }
          } @else {
            <button class="link" (click)="open.set(id(c)); load.emit(c)">{{ t('seeChanges') }}</button>
          }
        </li>
      } @empty {
        <li class="muted">{{ empty() || t('noCommits') }}</li>
      }
      @if (commits().length > limit()) {
        <li><button class="ghost" (click)="limit.set(limit() + 30)">{{ t('showMore', { n: commits().length - limit() }) }}</button></li>
      }
    </ul>
  `,
})
export class CommitList {
  readonly commits = input.required<Commit[]>();
  readonly colors = input.required<Map<string, string>>();
  readonly showRepo = input(false);
  readonly scroll = input(true);
  readonly timeOnly = input(false);
  readonly empty = input('');
  readonly load = output<Commit>();

  protected readonly limit = signal(30);
  protected readonly open = signal<string | null>(null);
  protected readonly shown = computed(() => this.commits().slice(0, this.limit()));
  protected readonly t = t;
  protected readonly fmt = fmt;
  protected readonly firstLine = firstLine;

  /** A fork has the same commits, with the same sha: only the repository tells them apart. */
  protected id = (c: Commit) => c.repo + c.sha;
  protected safeUrl = (u: string) => u.startsWith('https://github.com/');
  protected sum = (c: Commit, k: 'additions' | 'deletions') => (c.files ?? []).reduce((s, f) => s + f[k], 0);
  protected toggle(c: Commit) {
    this.open.set(this.open() === this.id(c) ? null : this.id(c));
  }
}
