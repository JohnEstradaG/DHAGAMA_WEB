import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Tarjeta centrada con la marca, para las pantallas públicas (olvidé mi contraseña, enlace del correo). */
@Component({
  selector: 'app-auth-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-screen items-center justify-center bg-surface-container-low px-4 py-8' },
  template: `
    <section class="w-full max-w-md rounded-2xl border-t-4 border-brand-orange bg-surface p-8 shadow-lg">
      <img src="logo.png" alt="Dhagama Transportes" class="mx-auto mb-4 block h-auto w-44" width="176" height="150" />
      <ng-content />
    </section>
  `,
})
export class AuthCardComponent {}