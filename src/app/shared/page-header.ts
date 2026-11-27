import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Encabezado de las pantallas internas. Los botones de acción van como contenido:
 * `<app-page-header title="Usuarios" subtitle="..."><button mat-flat-button>...</button></app-page-header>`
 */
@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mb-4 flex flex-wrap items-center justify-between gap-4' },
  template: `
    <div class="min-w-0">
      <h1 class="m-0 text-xl font-bold text-on-surface sm:text-2xl">{{ title() }}</h1>
      @if (subtitle()) {
        <p class="mt-1 mb-0 text-sm text-on-surface-variant sm:text-base">{{ subtitle() }}</p>
      }
    </div>
    <div class="flex flex-wrap gap-2"><ng-content /></div>
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
}
