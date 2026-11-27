import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { startWith } from 'rxjs';
import { BillsService } from '../../services/bills.service';
import { CatalogsService } from '../../services/catalogs.service';
import { BILLING_TYPE_LABEL, Bill, BillingType, Client } from '../../models/business.model';
import { errorMessage } from '../../shared/error-message';
import { AlertComponent } from '../../shared/alert';
import { formatDate, today } from '../../shared/format';

export interface BillFormDialogData {
  /** Factura a editar. Si es null, se crea una nueva. */
  bill: Bill | null;
}

/** Suma días a una fecha 'AAAA-MM-DD' sin pasar por la zona horaria. */
const addDays = (date: string, days: number): string => {
  const [y, m, d] = date.split('-').map(Number);
  const result = new Date(Date.UTC(y, m - 1, d + days));
  return result.toISOString().slice(0, 10);
};

/**
 * Alta y edición de factura. La fecha de pago es la fecha de factura más los días de crédito del cliente:
 * aquí se muestra como vista previa y la calcula la base de datos al guardar.
 */
@Component({
  selector: 'app-bill-form-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatProgressSpinnerModule, AlertComponent],
  template: `
    <h2 mat-dialog-title>{{ data.bill ? 'Editar factura' : 'Nueva factura' }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        <div class="grid grid-cols-1 gap-x-3 gap-y-1 pt-2 sm:grid-cols-2">
          <mat-form-field appearance="outline">
            <mat-label>Número de factura</mat-label>
            <input matInput formControlName="invoiceNumber" maxlength="50" autocomplete="off" required />
            @if (data.bill) {
              <mat-hint>No se puede cambiar</mat-hint>
            }
            @if (form.controls.invoiceNumber.invalid && form.controls.invoiceNumber.touched) {
              <mat-error>El número de factura es obligatorio</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Tipo de factura</mat-label>
            <mat-select formControlName="billingType" required>
              @for (type of types; track type.value) {
                <mat-option [value]="type.value">{{ type.label }}</mat-option>
              }
            </mat-select>
            @if (typeLocked()) {
              <mat-hint>Ya tiene viajes asignados</mat-hint>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="sm:col-span-2">
            <mat-label>Cliente</mat-label>
            <mat-select formControlName="idClient" required>
              @for (client of clients(); track client.id) {
                <mat-option [value]="client.id">{{ client.name }}</mat-option>
              }
            </mat-select>
            @if (data.bill) {
              <mat-hint>No se puede cambiar</mat-hint>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Fecha de factura</mat-label>
            <input matInput type="date" formControlName="invoiceDate" required />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Fecha de contra-recibo</mat-label>
            <input matInput type="date" formControlName="counterReceiptDate" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Semana</mat-label>
            <input matInput formControlName="week" maxlength="30" autocomplete="off" />
          </mat-form-field>

          <div class="mb-4 flex flex-col justify-center rounded-lg bg-brand-orange-soft px-4 py-2 text-sm">
            <span class="text-xs text-on-surface-variant">Fecha de pago ({{ creditDays() }} días de crédito)</span>
            <strong>{{ paymentDatePreview() }}</strong>
          </div>
        </div>
        @if (errorText(); as message) {
          <app-alert>{{ message }}</app-alert>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid || saving() || loading()">
          @if (saving()) {
            <mat-progress-spinner mode="indeterminate" diameter="20" />
          } @else {
            Guardar
          }
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class BillFormDialogComponent implements OnInit {
  protected readonly data = inject<BillFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<BillFormDialogComponent, Bill>>(MatDialogRef);
  private readonly bills = inject(BillsService);
  private readonly catalogs = inject(CatalogsService);

  protected readonly types = Object.entries(BILLING_TYPE_LABEL).map(([value, label]) => ({ value: value as BillingType, label }));
  protected readonly clients = signal<Client[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly errorText = signal<string | null>(null);
  protected readonly typeLocked = computed(() => !!this.data.bill && this.data.bill.travelsCount > 0);

  protected readonly form = new FormGroup({
    invoiceNumber: new FormControl({ value: this.data.bill?.invoiceNumber ?? '', disabled: !!this.data.bill }, { nonNullable: true, validators: [Validators.required, Validators.maxLength(50)] }),
    billingType: new FormControl<BillingType>(this.data.bill?.billingType ?? 'billable', { nonNullable: true, validators: [Validators.required] }),
    idClient: new FormControl<number | null>({ value: this.data.bill?.idClient ?? null, disabled: !!this.data.bill }, Validators.required),
    invoiceDate: new FormControl(this.data.bill?.invoiceDate ?? today(), { nonNullable: true, validators: [Validators.required] }),
    counterReceiptDate: new FormControl(this.data.bill?.counterReceiptDate ?? '', { nonNullable: true }),
    week: new FormControl(this.data.bill?.week ?? '', { nonNullable: true }),
  });

  private readonly values = toSignal(this.form.valueChanges.pipe(startWith(null)), { initialValue: null });

  protected readonly creditDays = computed(() => {
    this.values();
    const id = this.form.getRawValue().idClient;
    return this.clients().find((c) => c.id === id)?.creditDays ?? 0;
  });

  protected readonly paymentDatePreview = computed(() => {
    this.values();
    const { invoiceDate } = this.form.getRawValue();
    return /^\d{4}-\d{2}-\d{2}$/.test(invoiceDate) ? formatDate(addDays(invoiceDate, this.creditDays())) : '—';
  });

  constructor() {
    if (this.typeLocked()) this.form.controls.billingType.disable();
  }

  async ngOnInit(): Promise<void> {
    try {
      // Los clientes inactivos solo se muestran si la factura ya es de uno de ellos.
      this.clients.set(await this.catalogs.getAll<Client>('clients', { status: this.data.bill ? 0 : 1 }));
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudieron cargar los clientes'));
    } finally {
      this.loading.set(false);
    }
  }

  protected async save(): Promise<void> {
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.errorText.set(null);
    const v = this.form.getRawValue();
    const common = {
      invoiceDate: v.invoiceDate,
      counterReceiptDate: v.counterReceiptDate || null,
      week: v.week.trim() || null,
    };
    try {
      const bill = this.data.bill
        ? await this.bills.update(this.data.bill.id, { billingType: this.typeLocked() ? this.data.bill.billingType : v.billingType, ...common })
        : await this.bills.create({ invoiceNumber: v.invoiceNumber.trim(), billingType: v.billingType, idClient: v.idClient!, ...common });
      this.dialogRef.close(bill);
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudo guardar la factura'));
      this.saving.set(false);
    }
  }
}
