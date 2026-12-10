import { Component, computed, input } from '@angular/core';
import { Point } from './analysis';
import { num } from './i18n';

/** Column chart: one bar per day, per group of days, or per year. */
@Component({
  selector: 'app-timeline',
  template: `
    <div class="timeline" [class.wide-bars]="points().length <= 12" role="img" [attr.aria-label]="aria()">
      @for (p of points(); track $index) {
        <span class="tl-col" [title]="p.label + ': ' + (p.count === null ? '?' : num(p.count))">
          <span class="tl-bar" [class.unknown]="p.count === null" [style.height.%]="((p.count ?? 0) / max()) * 100"></span>
          @if (points().length <= 12) { <span class="tl-label">{{ p.label }}</span> }
        </span>
      }
    </div>
    @if (points().length > 12) {
      <div class="tl-axis muted">
        <span>{{ points()[0]?.label }}</span>
        <span>{{ caption() }}</span>
        <span>{{ points()[points().length - 1]?.label }}</span>
      </div>
    } @else {
      <div class="tl-axis muted"><span></span><span>{{ caption() }}</span><span></span></div>
    }
  `,
})
export class Timeline {
  readonly points = input.required<Point[]>();
  readonly caption = input('');
  readonly aria = input('');
  protected readonly num = num;
  protected readonly max = computed(() => Math.max(1, ...this.points().map((p) => p.count ?? 0)));
}
