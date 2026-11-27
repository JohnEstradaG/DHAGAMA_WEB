import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { BillsService } from '../../services/bills.service';
import { Bill } from '../../models/business.model';
import { errorMessage } from '../../shared/error-message';
import { AlertComponent } from '../../shared/alert';
import { money } from '../../shared/format';

export interface BillPaymentDialogData {
  bill: Bill;
}

/** Registra un abono. No puede ser mayor al saldo pendiente. */
@Component({
  selector: 'app-bill-payment-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule, AlertComponent],
  template: `
    <h2 mat-dialog-title>Registrar abono</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        <p class="mt-0 text-sm text-on-surface-variant">
          Factura {{ data.bill.invoiceNumber }} · {{ data.bill.clientName }}<br />
          Saldo pendiente: <strong class="text-on-surface">{{ money(data.bill.balance) }}</strong>
        </p>
        <mat-form-field appearance="outline" class="w-full">
          <mat-label>Monto del abono</mat-label>
          <input matInput type="number" min="0.01" step="0.01" [max]="data.bill.balance" formControlName="amount" required autocomplete="off" />
          <button mat-button matSuffix type="button" (click)="payAll()">Saldar</button>
          @if (form.controls.amount.hasError('required') || form.controls.amount.hasError('min')) {
            <mat-error>Ingresa un monto mayor a 0</mat-error>
          } @else if (form.controls.amount.hasError('max')) {
            <mat-error>No puede ser mayor al saldo pendiente</mat-error>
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
            Registrar abono
          }
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class BillPaymentDialogComponent {
  protected readonly data = inject<BillPaymentDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<BillPaymentDialogComponent, Bill>>(MatDialogRef);
  private readonly bills = inject(BillsService);

  protected readonly money = money;
  protected readonly saving = signal(false);
  protected readonly errorText = signal<string | null>(null);
  protected readonly form = new FormGroup({
    amount: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01), Validators.max(this.data.bill.balance)]),
  });

  protected payAll(): void {
    this.form.controls.amount.setValue(this.data.bill.balance);
  }

  protected async save(): Promise<void> {
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.errorText.set(null);
    try {
      this.dialogRef.close(await this.bills.addPayment(this.data.bill.id, Number(this.form.getRawValue().amount)));
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudo registrar el abono'));
      this.saving.set(false);
    }
  }
}
