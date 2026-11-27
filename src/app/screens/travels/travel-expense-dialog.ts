import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { CatalogsService } from '../../services/catalogs.service';
import { TravelsService } from '../../services/travels.service';
import { ExpenseType, Travel, TravelExpense } from '../../models/business.model';
import { errorMessage } from '../../shared/error-message';
import { AlertComponent } from '../../shared/alert';
import { money } from '../../shared/format';

export interface TravelExpenseDialogData {
  travel: Travel;
}

/** Gastos de un viaje: lista de los que ya tiene y alta de uno nuevo. Los gastos no se editan ni se borran. */
@Component({
  selector: 'app-travel-expense-dialog',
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
    <h2 mat-dialog-title>Gastos del viaje {{ data.travel.id }}</h2>
    <mat-dialog-content>
      <p class="mt-0 text-sm text-on-surface-variant">
        {{ data.travel.clientName }} · {{ data.travel.unitPlates }} · {{ data.travel.operatorName }}
      </p>

      @if (expenses().length) {
        <div class="mb-4 overflow-x-auto rounded-lg border border-outline-variant">
          <table class="w-full text-sm">
            <thead class="bg-surface-container text-left text-xs text-on-surface-variant">
              <tr>
                <th class="px-3 py-2">Tipo</th>
                <th class="px-3 py-2 text-right">Monto</th>
                <th class="px-3 py-2 text-right">IVA</th>
                <th class="px-3 py-2 text-right">Retención</th>
                <th class="px-3 py-2 text-right">Total</th>
                <th class="px-3 py-2">Comentario</th>
              </tr>
            </thead>
            <tbody>
              @for (expense of expenses(); track expense.id) {
                <tr class="border-t border-outline-variant">
                  <td class="px-3 py-2">{{ expense.expenseType }}</td>
                  <td class="px-3 py-2 text-right tabular-nums">{{ money(expense.amount) }}</td>
                  <td class="px-3 py-2 text-right tabular-nums">{{ money(expense.ivaAmount) }}</td>
                  <td class="px-3 py-2 text-right tabular-nums">{{ money(expense.retentionAmount) }}</td>
                  <td class="px-3 py-2 text-right font-semibold tabular-nums">{{ money(expense.total) }}</td>
                  <td class="px-3 py-2">{{ expense.comment }}</td>
                </tr>
              }
            </tbody>
            <tfoot>
              <tr class="border-t-2 border-outline-variant font-bold">
                <td class="px-3 py-2" colspan="4">Total de gastos</td>
                <td class="px-3 py-2 text-right tabular-nums">{{ money(expensesTotal()) }}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      } @else {
        <p class="mb-4 rounded-lg bg-surface-container px-4 py-3 text-sm text-on-surface-variant">Este viaje todavía no tiene gastos.</p>
      }

      @if (locked()) {
        <app-alert type="info">Este viaje ya se pagó al propietario y no admite más gastos.</app-alert>
      } @else {
        <form id="expense-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
          <h3 class="mt-0 mb-2 text-base font-semibold">Agregar gasto</h3>
          <div class="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
            <mat-form-field appearance="outline">
              <mat-label>Tipo de gasto</mat-label>
              <mat-select formControlName="idExpenseType" required>
                @for (type of types(); track type.id) {
                  <mat-option [value]="type.id">{{ type.name }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Monto (sin IVA)</mat-label>
              <input matInput type="number" min="0.01" step="0.01" formControlName="amount" required />
              <mat-hint>El IVA y la retención se calculan solos.</mat-hint>
              @if (form.controls.amount.invalid && form.controls.amount.touched) {
                <mat-error>Ingresa un monto mayor a 0</mat-error>
              }
            </mat-form-field>
            <mat-form-field appearance="outline" class="sm:col-span-2">
              <mat-label>Comentario {{ commentRequired() ? '' : '(opcional)' }}</mat-label>
              <input matInput formControlName="comment" maxlength="255" autocomplete="off" [required]="commentRequired()" />
              @if (form.controls.comment.hasError('required')) {
                <mat-error>El comentario es obligatorio para este tipo de gasto</mat-error>
              }
            </mat-form-field>
          </div>
        </form>
      }
      @if (errorText(); as message) {
        <app-alert>{{ message }}</app-alert>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" [mat-dialog-close]="changed()">Cerrar</button>
      @if (!locked()) {
        <button mat-flat-button type="submit" form="expense-form" [disabled]="form.invalid || saving()">
          @if (saving()) {
            <mat-progress-spinner mode="indeterminate" diameter="20" />
          } @else {
            Agregar gasto
          }
        </button>
      }
    </mat-dialog-actions>
  `,
})
export class TravelExpenseDialogComponent implements OnInit {
  protected readonly data = inject<TravelExpenseDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<TravelExpenseDialogComponent, boolean>>(MatDialogRef);
  private readonly catalogs = inject(CatalogsService);
  private readonly travels = inject(TravelsService);

  protected readonly money = money;
  protected readonly types = signal<ExpenseType[]>([]);
  protected readonly expenses = signal<TravelExpense[]>([]);
  protected readonly saving = signal(false);
  protected readonly changed = signal(false);
  protected readonly errorText = signal<string | null>(null);
  protected readonly locked = signal(!!this.data.travel.ownerPaid);

  protected readonly form = new FormGroup({
    idExpenseType: new FormControl<number | null>(null, Validators.required),
    amount: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
    comment: new FormControl('', { nonNullable: true }),
  });

  private readonly selectedType = signal<number | null>(null);
  protected readonly commentRequired = computed(() => !!this.types().find((t) => t.id === this.selectedType())?.requiresComment);
  protected readonly expensesTotal = computed(() => this.expenses().reduce((sum, e) => sum + e.total, 0));

  constructor() {
    this.form.controls.idExpenseType.valueChanges.subscribe((id) => {
      this.selectedType.set(id);
      const comment = this.form.controls.comment;
      comment.setValidators(this.commentRequired() ? [Validators.required] : []);
      comment.updateValueAndValidity();
    });
  }

  async ngOnInit(): Promise<void> {
    try {
      const [lookups, travel] = await Promise.all([this.catalogs.getLookups(), this.travels.getOne(this.data.travel.id)]);
      this.types.set(lookups.expenseTypes);
      this.expenses.set(travel.expenses ?? []);
      this.locked.set(!!travel.ownerPaid);
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudieron cargar los gastos'));
    }
  }

  protected async save(): Promise<void> {
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.errorText.set(null);
    const value = this.form.getRawValue();
    try {
      const travel = await this.travels.addExpense(this.data.travel.id, {
        idExpenseType: value.idExpenseType!,
        amount: Number(value.amount),
        comment: value.comment.trim() || null,
      });
      this.expenses.set(travel.expenses);
      this.changed.set(true);
      this.form.reset({ idExpenseType: null, amount: null, comment: '' });
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudo agregar el gasto'));
    } finally {
      this.saving.set(false);
    }
  }
}
