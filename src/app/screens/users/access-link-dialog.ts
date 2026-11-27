import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Clipboard } from '@angular/cdk/clipboard';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AlertComponent } from '../../shared/alert';

export interface AccessLinkDialogData {
  title: string;
  name: string;
  link: string;
}

/**
 * Se muestra solo en desarrollo, cuando el correo no está configurado:
 * permite copiar el enlace para compartirlo a mano.
 */
@Component({
  selector: 'app-access-link-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, MatIconModule, AlertComponent],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      <div class="flex flex-col gap-3">
      <app-alert type="warning">
        El correo todavía no está configurado, así que no se envió. Comparte este enlace con
        <strong>{{ data.name }}</strong> para que defina su contraseña.
      </app-alert>
      <code class="block rounded-lg bg-surface-container-high px-3 py-2.5 text-sm break-all select-all">{{ data.link }}</code>
      </div>
      </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cerrar</button>
      <button mat-flat-button type="button" (click)="copy()">
        <mat-icon>{{ copied() ? 'check' : 'content_copy' }}</mat-icon>
        {{ copied() ? 'Copiado' : 'Copiar enlace' }}
      </button>
    </mat-dialog-actions>
  `,
})
export class AccessLinkDialogComponent {
  protected readonly data = inject<AccessLinkDialogData>(MAT_DIALOG_DATA);
  private readonly clipboard = inject(Clipboard);
  protected readonly copied = signal(false);

  protected copy(): void {
    this.copied.set(this.clipboard.copy(this.data.link));
  }
}
