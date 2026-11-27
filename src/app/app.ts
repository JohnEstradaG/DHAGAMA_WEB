import { Component, DestroyRef, inject, Injector, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterOutlet } from '@angular/router';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `<router-outlet />`,
})
export class App implements OnInit {
  private readonly swUpdate = inject(SwUpdate);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    // Solo en producción (en desarrollo el service worker está apagado).
    if (!this.swUpdate.isEnabled) return;

    // Cuando se publica una versión nueva, el service worker la descarga en segundo plano
    // y aquí se ofrece aplicarla. No se recarga solo para no perder lo que se esté capturando.
    this.swUpdate.versionUpdates
      .pipe(
        filter((event): event is VersionReadyEvent => event.type === 'VERSION_READY'),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => void this.offerReload());

    // Si quedó una versión dañada en caché, recargar la recupera.
    this.swUpdate.unrecoverable.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => document.location.reload());
  }

  /** La barra de mensajes se carga solo aquí, para no sumarla a la carga inicial de la app. */
  private async offerReload(): Promise<void> {
    const { MatSnackBar } = await import('@angular/material/snack-bar');
    this.injector
      .get(MatSnackBar)
      .open('Hay una versión nueva de Dhagama.', 'Actualizar')
      .onAction()
      .subscribe(() => document.location.reload());
  }
}
