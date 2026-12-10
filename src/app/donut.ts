import { Component, computed, input } from '@angular/core';
import { Bar } from './analysis';
import { num } from './i18n';

/** Round chart with its legend: colour, name, value and share of each slice. */
@Component({
  selector: 'app-donut',
  template: `
    <div class="donut-wrap">
      <svg class="donut" viewBox="0 0 42 42" role="img" [attr.aria-label]="aria()">
        <circle class="donut-track" cx="21" cy="21" r="15.915" />
        @for (s of slices(); track s.label) {
          <circle class="donut-slice" cx="21" cy="21" r="15.915" [attr.stroke]="s.color"
                  [attr.stroke-dasharray]="s.pct + ' ' + (100 - s.pct)" [attr.stroke-dashoffset]="s.offset">
            <title>{{ s.label }}: {{ s.pct.toFixed(1) }}%</title>
          </circle>
        }
        <text class="donut-total" x="21" y="19.5">{{ center() }}</text>
        <text class="donut-unit" x="21" y="25">{{ unit() }}</text>
      </svg>
      <ul class="legend-list">
        @for (s of slices(); track s.label) {
          <li>
            <span class="dot" [style.background]="s.color"></span>
            <span class="lg-name" [title]="s.label">{{ s.label }}</span>
            @if (notes()[s.label]; as n) { <span class="lg-note">{{ n }}</span> }
            <span class="lg-pct">{{ round(s.pct) }}%</span>
          </li>
        }
      </ul>
    </div>
  `,
})
export class Donut {
  readonly items = input.required<Bar[]>();
  readonly center = input('');
  readonly unit = input('');
  readonly notes = input<Record<string, string>>({});
  protected readonly round = Math.round;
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
