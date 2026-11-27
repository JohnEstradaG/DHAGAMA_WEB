import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Tone, TONE_CLASSES } from './tone';

/**
 * success / warning / danger / neutral se conservan por compatibilidad; también acepta los tonos de la
 * paleta (blue para tarjeta, violet para transferencia, gold para acento). Igual que StatusChip en la app.
 */
export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | Tone;

const ALIASES: Record<'success' | 'warning' | 'danger' | 'info', Tone> = {
  success: 'green',
  warning: 'amber',
  danger: 'red',
  info: 'blue',
};

/** Etiqueta de estado: `<app-badge tone="success">Activo</app-badge>`. */
@Component({
  selector: 'app-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="classes()"><ng-content /></span>`,
})
export class BadgeComponent {
  readonly tone = input<BadgeTone>('neutral');

  protected readonly classes = computed(() => {
    const t = this.tone();
    const tone: Tone = t in ALIASES ? ALIASES[t as keyof typeof ALIASES] : (t as Tone);
    return `inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE_CLASSES[tone]}`;
  });
}