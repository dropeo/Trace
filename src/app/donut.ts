import { Component, computed, input } from '@angular/core';
import { Bar } from './analysis';
import { num } from './i18n';

/** Round chart: share of each slice, total in the middle. */
@Component({
  selector: 'app-donut',
  template: `
    <svg class="donut" viewBox="0 0 42 42" role="img" [attr.aria-label]="aria()">
      <circle class="donut-track" cx="21" cy="21" r="15.915" />
      @for (s of slices(); track s.label) {
        <circle class="donut-slice" cx="21" cy="21" r="15.915" [attr.stroke]="s.color"
                [attr.stroke-dasharray]="s.pct + ' ' + (100 - s.pct)" [attr.stroke-dashoffset]="s.offset">
          <title>{{ s.label }}: {{ s.pct.toFixed(1) }}%</title>
        </circle>
      }
      <text class="donut-total" x="21" y="21">{{ center() }}</text>
    </svg>
  `,
})
export class Donut {
  readonly items = input.required<Bar[]>();
  readonly center = input('');
  protected readonly slices = computed(() => {
    const total = this.items().reduce((s, b) => s + b.value, 0) || 1;
    let done = 0;
    return this.items().map((b) => {
      const pct = (b.value / total) * 100;
      const slice = { label: b.label, color: b.color ?? '#8b8b93', pct, offset: 25 - done }; // 25 starts at 12 o'clock
      done += pct;
      return slice;
    });
  });
  protected readonly aria = computed(() => this.slices().map((s) => `${s.label} ${num(Math.round(s.pct))}%`).join(', '));
}
