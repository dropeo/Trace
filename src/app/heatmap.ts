import { Component, computed, input, output } from '@angular/core';
import { Day, dayKey } from './analysis';
import { fmt, t } from './i18n';

/** GitHub-style activity calendar; each day is a button that opens that day's commits. */
@Component({
  selector: 'app-heatmap',
  template: `
    <div class="heat" role="group" [attr.aria-label]="t('dailyActivity', { n: days().length })">
      @for (c of cells(); track $index) {
        @if (c) {
          <button type="button" class="cell" [attr.data-l]="c.level" [class.sel]="c.key === selected()"
                  [attr.aria-pressed]="c.key === selected()" [title]="fmt(c.date, 'dayLong') + ': ' + c.count"
                  [attr.aria-label]="fmt(c.date, 'dayLong') + ': ' + c.count + ' commits'" (click)="pick.emit(c.date)"></button>
        } @else {
          <span class="cell pad"></span>
        }
      }
    </div>
    <div class="legend muted">
      {{ t('less') }}
      @for (l of [0, 1, 2, 3, 4]; track l) { <span class="cell" [attr.data-l]="l"></span> }
      {{ t('more') }}
    </div>
  `,
})
export class Heatmap {
  readonly days = input.required<Day[]>();
  readonly selected = input<string | null>(null);
  readonly pick = output<Date>();
  protected readonly t = t;
  protected readonly fmt = fmt;
  protected readonly cells = computed(() => {
    const days = this.days();
    const max = Math.max(1, ...days.map((d) => d.count));
    const pad = days.length ? days[0].date.getDay() : 0; // first column starts on Sunday
    return [
      ...Array<null>(pad).fill(null),
      ...days.map((d) => ({ ...d, key: dayKey(d.date), level: d.count ? Math.ceil((d.count / max) * 4) : 0 })),
    ];
  });
}
