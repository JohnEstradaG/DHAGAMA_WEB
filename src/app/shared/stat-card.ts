import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { Tone, TONE_CLASSES, TONE_TEXT } from './tone';

/**
 * Número importante con su ícono de color: "Vendido hoy $1,250".
 * Igual que StatCard en la app. Si tiene `link`, toda la tarjeta lleva a esa pantalla.
 */
@Component({
  selector: 'app-stat-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, MatIconModule],
  host: { class: 'block min-w-0' },
  template: `
    @if (link()) {
      <a [routerLink]="link()" class="block h-full rounded-xl no-underline focus-visible:outline-2 focus-visible:outline-primary">
        <ng-container *ngTemplateOutlet="body" />
      </a>
    } @else {
      <ng-container *ngTemplateOutlet="body" />
    }
    <ng-template #body>
      <div
        class="flex h-full items-start gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-3 transition-colors sm:p-4"
        [class.hover:bg-surface-container-low]="!!link()"
      >
        <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl" [class]="iconClasses()">
          <mat-icon class="!size-6 !text-2xl">{{ icon() }}</mat-icon>
        </span>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-xs text-on-surface-variant sm:text-sm">{{ label() }}</span>
          <span class="block truncate text-xl font-bold tabular-nums sm:text-2xl" [class]="valueClasses()">{{ value() }}</span>
          @if (detail()) {
            <span class="line-clamp-2 block text-xs text-on-surface-variant">{{ detail() }}</span>
          }
        </span>
      </div>
    </ng-template>
  `,
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly icon = input.required<string>();
  readonly tone = input<Tone>('navy');
  readonly detail = input<string | null>(null);
  readonly link = input<string | null>(null);
  /** Color del número: por omisión el normal; 'tone' lo pinta del tono (por ejemplo, ganancia en verde). */
  readonly valueTone = input<Tone | null>(null);

  protected readonly iconClasses = computed(() => TONE_CLASSES[this.tone()]);
  protected readonly valueClasses = computed(() => {
    const t = this.valueTone();
    return t ? TONE_TEXT[t] : 'text-on-surface';
  });
}
