import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

export type AlertType = 'error' | 'warning' | 'info';

const TYPES: Record<AlertType, { classes: string; icon: string }> = {
  error: { classes: 'bg-error-container text-on-error-container', icon: 'error' },
  warning: { classes: 'bg-amber-100 text-amber-900', icon: 'warning' },
  info: { classes: 'bg-primary-container text-on-primary-container', icon: 'info' },
};

/** Aviso dentro de un formulario o diálogo: `<app-alert type="error">Mensaje</app-alert>`. */
@Component({
  selector: 'app-alert',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  host: { class: 'block' },
  template: `
    <div [class]="classes()" [attr.role]="type() === 'error' ? 'alert' : 'status'">
      <mat-icon class="!size-5 shrink-0 !text-xl">{{ icon() }}</mat-icon>
      <div class="min-w-0"><ng-content /></div>
    </div>
  `,
})
export class AlertComponent {
  readonly type = input<AlertType>('error');

  protected readonly icon = computed(() => TYPES[this.type()].icon);
  protected readonly classes = computed(() => `flex gap-2 rounded-lg px-3.5 py-2.5 text-sm ${TYPES[this.type()].classes}`);
}
