import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TravelsService } from '../../services/travels.service';
import { Travel } from '../../models/business.model';
import { errorMessage } from '../../shared/error-message';
import { AlertComponent } from '../../shared/alert';

export interface TravelFolioDialogData {
  travel: Travel;
}

/** Asigna el folio al viaje y lo pasa de Capturado a Foliado. Después ya no se edita ni se elimina. */
@Component({
  selector: 'app-travel-folio-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule, AlertComponent],
  template: `
    <h2 mat-dialog-title>Foliar viaje {{ data.travel.id }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        <p class="mt-0 text-sm text-on-surface-variant">
          {{ data.travel.clientName }} · {{ data.travel.unitPlates }}. Al foliarlo ya no se podrá editar ni eliminar, y quedará listo para asignarlo a una factura.
        </p>
        <mat-form-field appearance="outline" class="w-full">
          <mat-label>Folio</mat-label>
          <input matInput formControlName="folio" maxlength="50" autocomplete="off" required />
          @if (form.controls.folio.invalid && form.controls.folio.touched) {
            <mat-error>El folio es obligatorio</mat-error>
          }
        </mat-form-field>
        @if (errorText(); as message) {
          <app-alert>{{ message }}</app-alert>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid || saving()">
          @if (saving()) {
            <mat-progress-spinner mode="indeterminate" diameter="20" />
          } @else {
            Foliar
          }
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class TravelFolioDialogComponent {
  protected readonly data = inject<TravelFolioDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<TravelFolioDialogComponent, boolean>>(MatDialogRef);
  private readonly travels = inject(TravelsService);

  protected readonly saving = signal(false);
  protected readonly errorText = signal<string | null>(null);
  protected readonly form = new FormGroup({
    folio: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(50)] }),
  });

  protected async save(): Promise<void> {
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.errorText.set(null);
    try {
      await this.travels.setFolio(this.data.travel.id, this.form.getRawValue().folio.trim());
      this.dialogRef.close(true);
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudo foliar el viaje'));
      this.saving.set(false);
    }
  }
}
