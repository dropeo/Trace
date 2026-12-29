import { Component, computed, input } from '@angular/core';
import { Bar } from './analysis';
import { t } from './i18n';

/** Horizontal bars, used for the most changed files and folders. */
@Component({
  selector: 'app-bar-list',
  template: `
    @for (b of items(); track b.label) {
      <div class="bar-row" role="img" [attr.aria-label]="b.label + ': ' + b.value">
        <span class="bar-label" [title]="b.label">{{ b.label }}</span>
        <span class="bar-track"><span class="bar-fill" [style.width.%]="(b.value / max()) * 100" [style.background]="b.color ?? 'var(--accent)'"></span></span>
        <span class="bar-value">{{ b.value }}</span>
      </div>
    } @empty {
      <p class="muted">{{ empty() || t('noData') }}</p>
    }
  `,
})
export class BarList {
  readonly items = input.required<Bar[]>();
  readonly empty = input('');
  protected readonly t = t;
  protected readonly max = computed(() => Math.max(1, ...this.items().map((b) => b.value)));
}
