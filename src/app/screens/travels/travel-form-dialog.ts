import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { CatalogsService } from '../../services/catalogs.service';
import { TravelsService } from '../../services/travels.service';
import { Destination, Operator, Rate, TRIP_TYPE_LABEL, Travel, TripType, Unit } from '../../models/business.model';
import { errorMessage } from '../../shared/error-message';
import { AlertComponent } from '../../shared/alert';
import { fullName, MONTHS, money, today } from '../../shared/format';

export interface TravelFormDialogData {
  /** Viaje a editar. Si es null, se captura uno nuevo. */
  travel: Travel | null;
}

/** Captura o edición de un viaje. Cliente, destino de entrega y monto salen de la tarifa; el propietario, de la unidad. */
@Component({
  selector: 'app-travel-form-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatProgressSpinnerModule,
    AlertComponent,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.travel ? 'Editar viaje' : 'Nuevo viaje' }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        <div class="grid grid-cols-1 gap-x-3 gap-y-1 pt-2 sm:grid-cols-2">
          <mat-form-field appearance="outline">
            <mat-label>Tipo de viaje</mat-label>
            <mat-select formControlName="tripType" required>
              @for (type of tripTypes; track type.value) {
                <mat-option [value]="type.value">{{ type.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Unidad</mat-label>
            <mat-select formControlName="idUnit" required>
              @for (unit of units(); track unit.id) {
                <mat-option [value]="unit.id">{{ unit.plates }} · {{ unit.ownerName }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline" class="sm:col-span-2">
            <mat-label>Tarifa</mat-label>
            <mat-select formControlName="idRate" required>
              @for (rate of rates(); track rate.id) {
                <mat-option [value]="rate.id">{{ rate.name }} · {{ rate.clientName }} · {{ money(rate.amount) }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          @if (selectedRate(); as rate) {
            <div class="mb-3 grid gap-x-4 gap-y-1 rounded-lg bg-brand-orange-soft px-4 py-3 text-sm sm:col-span-2 sm:grid-cols-3">
              <div>
                <span class="block text-xs text-on-surface-variant">Cliente</span>
                <strong>{{ rate.clientName }}</strong>
              </div>
              <div>
                <span class="block text-xs text-on-surface-variant">Destino de entrega</span>
                <strong>{{ rate.deliveryDestinationName }}</strong>
              </div>
              <div>
                <span class="block text-xs text-on-surface-variant">Monto (sin IVA)</span>
                <strong>{{ money(rate.amount) }}</strong>
              </div>
            </div>
          }

          <mat-form-field appearance="outline">
            <mat-label>Destino de carga</mat-label>
            <mat-select formControlName="idLoadDestination" required>
              @for (destination of loadDestinations(); track destination.id) {
                <mat-option [value]="destination.id">{{ destination.shortName }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Operador</mat-label>
            <mat-select formControlName="idOperator" required>
              @for (operator of operators(); track operator.id) {
                <mat-option [value]="operator.id">{{ name(operator) }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Fecha de carga</mat-label>
            <input matInput type="date" formControlName="uploadDate" required />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Fecha de entrega</mat-label>
            <input matInput type="date" formControlName="deliveryDate" required [min]="form.controls.uploadDate.value" />
            @if (form.controls.deliveryDate.hasError('beforeLoad')) {
              <mat-error>No puede ser anterior a la fecha de carga</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Periodo (mes)</mat-label>
            <mat-select formControlName="periodMonth" required>
              @for (month of months; track month.value) {
                <mat-option [value]="month.value">{{ month.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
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
export class TravelFormDialogComponent implements OnInit {
  protected readonly data = inject<TravelFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<TravelFormDialogComponent, boolean>>(MatDialogRef);
  private readonly catalogs = inject(CatalogsService);
  private readonly travels = inject(TravelsService);

  protected readonly money = money;
  protected readonly tripTypes = Object.entries(TRIP_TYPE_LABEL).map(([value, label]) => ({ value: value as TripType, label }));
  protected readonly months = MONTHS.map((label, i) => ({ value: i + 1, label }));

  protected readonly rates = signal<Rate[]>([]);
  protected readonly units = signal<Unit[]>([]);
  protected readonly operators = signal<Operator[]>([]);
  protected readonly loadDestinations = signal<Destination[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly errorText = signal<string | null>(null);

  protected readonly form = new FormGroup({
    tripType: new FormControl<TripType>(this.data.travel?.tripType ?? 'local', { nonNullable: true, validators: [Validators.required] }),
    idRate: new FormControl<number | null>(this.data.travel?.idRate ?? null, Validators.required),
    idUnit: new FormControl<number | null>(this.data.travel?.idUnit ?? null, Validators.required),
    idLoadDestination: new FormControl<number | null>(this.data.travel?.idLoadDestination ?? null, Validators.required),
    idOperator: new FormControl<number | null>(this.data.travel?.idOperator ?? null, Validators.required),
    uploadDate: new FormControl(this.data.travel?.uploadDate ?? today(), { nonNullable: true, validators: [Validators.required] }),
    deliveryDate: new FormControl(this.data.travel?.deliveryDate ?? today(), { nonNullable: true, validators: [Validators.required] }),
    periodMonth: new FormControl<number>(this.data.travel?.periodMonth ?? new Date().getMonth() + 1, { nonNullable: true, validators: [Validators.required] }),
  });

  protected readonly selectedRate = signal<Rate | null>(null);

  constructor() {
    this.form.controls.idRate.valueChanges.subscribe((id) => this.selectedRate.set(this.rates().find((r) => r.id === id) ?? null));
    // El periodo sigue al mes de la entrega mientras se captura un viaje nuevo.
    this.form.controls.deliveryDate.valueChanges.subscribe((date) => {
      if (!this.data.travel && /^\d{4}-\d{2}-\d{2}$/.test(date)) this.form.controls.periodMonth.setValue(Number(date.slice(5, 7)));
      this.checkDates();
    });
    this.form.controls.uploadDate.valueChanges.subscribe(() => this.checkDates());
  }

  protected name(operator: Operator): string {
    return fullName(operator.name, operator.middleName, operator.lastName);
  }

  private checkDates(): void {
    const { uploadDate, deliveryDate } = this.form.getRawValue();
    const control = this.form.controls.deliveryDate;
    const errors = { ...(control.errors ?? {}) };
    if (uploadDate && deliveryDate && deliveryDate < uploadDate) errors['beforeLoad'] = true;
    else delete errors['beforeLoad'];
    control.setErrors(Object.keys(errors).length ? errors : null);
  }

  async ngOnInit(): Promise<void> {
    try {
      const [rates, units, operators, destinations] = await Promise.all([
        this.catalogs.getAll<Rate>('rates', { status: 1 }),
        this.catalogs.getAll<Unit>('units', { status: 1 }),
        this.catalogs.getAll<Operator>('operators', { status: 1 }),
        this.catalogs.getAll<Destination>('destinations', { status: 1, type: 'load' }),
      ]);
      this.rates.set(rates);
      this.units.set(units);
      this.operators.set(operators);
      this.loadDestinations.set(destinations);
      this.selectedRate.set(rates.find((r) => r.id === this.form.controls.idRate.value) ?? null);
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudieron cargar las listas del formulario'));
    } finally {
      this.loading.set(false);
    }
  }

  protected async save(): Promise<void> {
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.errorText.set(null);
    const value = this.form.getRawValue();
    const body = {
      tripType: value.tripType,
      idRate: value.idRate!,
      idUnit: value.idUnit!,
      idLoadDestination: value.idLoadDestination!,
      idOperator: value.idOperator!,
      uploadDate: value.uploadDate,
      deliveryDate: value.deliveryDate,
      periodMonth: value.periodMonth,
    };
    try {
      if (this.data.travel) await this.travels.update(this.data.travel.id, body);
      else await this.travels.create(body);
      this.dialogRef.close(true);
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudo guardar el viaje'));
      this.saving.set(false);
    }
  }
}
