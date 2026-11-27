import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TravelsService } from '../../services/travels.service';
import { TRAVEL_STATUS, TRIP_TYPE_LABEL, Travel } from '../../models/business.model';
import { AlertComponent } from '../../shared/alert';
import { BadgeComponent } from '../../shared/badge';
import { errorMessage } from '../../shared/error-message';
import { formatDate, monthName, money } from '../../shared/format';
import { AuthService } from '../../services/auth.service';
import { Role } from '../../models/user.model';

export interface TravelDetailDialogData {
  id: number;
}

/** Detalle de un viaje: datos, desglose de importes y gastos. El pago a operador y propietario lo ve solo el Administrador. */
@Component({
  selector: 'app-travel-detail-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, MatProgressSpinnerModule, AlertComponent, BadgeComponent],
  template: `
    <h2 mat-dialog-title>Viaje {{ data.id }}</h2>
    <mat-dialog-content>
      @if (travel(); as t) {
        <div class="mb-4 flex flex-wrap items-center gap-2">
          <app-badge [tone]="status().tone">{{ status().label }}</app-badge>
          <app-badge>{{ tripType() }}</app-badge>
          @if (t.invoiceFolio) {
            <span class="text-sm text-on-surface-variant">Folio {{ t.invoiceFolio }}</span>
          }
          @if (t.billInvoiceNumber) {
            <span class="text-sm text-on-surface-variant">· Factura {{ t.billInvoiceNumber }}</span>
          }
        </div>

        <dl class="m-0 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
          @for (item of info(); track item.label) {
            <div class="min-w-0">
              <dt class="text-xs text-on-surface-variant">{{ item.label }}</dt>
              <dd class="m-0 font-medium break-words">{{ item.value }}</dd>
            </div>
          }
        </dl>

        <h3 class="mt-6 mb-2 text-base font-semibold">Importes</h3>
        <div class="overflow-hidden rounded-lg border border-outline-variant text-sm">
          <table class="w-full">
            <thead class="bg-surface-container text-left text-xs text-on-surface-variant">
              <tr>
                <th class="px-3 py-2"></th>
                <th class="px-3 py-2 text-right">Monto</th>
                <th class="px-3 py-2 text-right">IVA</th>
                <th class="px-3 py-2 text-right">Retención</th>
                <th class="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody class="tabular-nums">
              <tr class="border-t border-outline-variant">
                <td class="px-3 py-2">Viaje</td>
                <td class="px-3 py-2 text-right">{{ money(t.tripAmount) }}</td>
                <td class="px-3 py-2 text-right">{{ money(t.tripIva) }}</td>
                <td class="px-3 py-2 text-right">{{ money(t.tripRetention) }}</td>
                <td class="px-3 py-2 text-right">{{ money(t.tripTotal) }}</td>
              </tr>
              <tr class="border-t border-outline-variant">
                <td class="px-3 py-2">Gastos</td>
                <td class="px-3 py-2 text-right">{{ money(t.expensesAmount) }}</td>
                <td class="px-3 py-2 text-right">{{ money(t.expensesIva) }}</td>
                <td class="px-3 py-2 text-right">{{ money(t.expensesRetention) }}</td>
                <td class="px-3 py-2 text-right">{{ money(t.expensesTotal) }}</td>
              </tr>
              <tr class="border-t-2 border-outline-variant bg-brand-orange-soft font-bold">
                <td class="px-3 py-2">Total</td>
                <td class="px-3 py-2 text-right">{{ money(t.tripAmount + t.expensesAmount) }}</td>
                <td class="px-3 py-2 text-right">{{ money(t.iva) }}</td>
                <td class="px-3 py-2 text-right">{{ money(t.retention) }}</td>
                <td class="px-3 py-2 text-right">{{ money(t.total) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        @if (t.expenses?.length) {
          <h3 class="mt-6 mb-2 text-base font-semibold">Gastos</h3>
          <ul class="m-0 list-none p-0 text-sm">
            @for (expense of t.expenses; track expense.id) {
              <li class="flex justify-between gap-3 border-b border-outline-variant py-1.5">
                <span>{{ expense.expenseType }}@if (expense.comment && expense.comment !== 'N/A') { · {{ expense.comment }} }</span>
                <span class="tabular-nums">{{ money(expense.total) }}</span>
              </li>
            }
          </ul>
        }

        @if (isAdmin()) {
          <h3 class="mt-6 mb-2 text-base font-semibold">Nómina</h3>
          <dl class="m-0 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div>
              <dt class="text-xs text-on-surface-variant">Pago al operador</dt>
              <dd class="m-0 font-medium">{{ money(t.driverPay) }} · {{ t.driverPaid ? 'pagado' : 'pendiente' }}</dd>
            </div>
            <div>
              <dt class="text-xs text-on-surface-variant">Pago al propietario</dt>
              <dd class="m-0 font-medium">{{ money(t.ownerPay) }} · {{ t.ownerPaid ? 'pagado' : 'pendiente' }}</dd>
            </div>
          </dl>
        }
      } @else if (errorText(); as message) {
        <app-alert>{{ message }}</app-alert>
      } @else {
        <div class="flex justify-center py-10"><mat-progress-spinner mode="indeterminate" diameter="36" /></div>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cerrar</button>
    </mat-dialog-actions>
  `,
})
export class TravelDetailDialogComponent implements OnInit {
  protected readonly data = inject<TravelDetailDialogData>(MAT_DIALOG_DATA);
  private readonly travels = inject(TravelsService);
  private readonly auth = inject(AuthService);

  protected readonly money = money;
  protected readonly travel = signal<Travel | null>(null);
  protected readonly errorText = signal<string | null>(null);
  protected readonly isAdmin = computed(() => this.auth.hasRole(Role.Admin));

  protected readonly status = computed(() => TRAVEL_STATUS[this.travel()?.idTravelStatus ?? 1]);
  protected readonly tripType = computed(() => TRIP_TYPE_LABEL[this.travel()?.tripType ?? 'local']);
  protected readonly info = computed(() => {
    const t = this.travel();
    if (!t) return [];
    return [
      { label: 'Cliente', value: t.clientName },
      { label: 'Tarifa', value: t.rateName },
      { label: 'Destino de entrega', value: t.deliveryDestinationName },
      { label: 'Destino de carga', value: t.loadDestinationName },
      { label: 'Unidad', value: t.unitPlates },
      { label: 'Propietario', value: t.ownerName },
      { label: 'Operador', value: t.operatorName },
      { label: 'Fecha de carga', value: formatDate(t.uploadDate) },
      { label: 'Fecha de entrega', value: formatDate(t.deliveryDate) },
      { label: 'Periodo', value: monthName(t.periodMonth) },
    ];
  });

  async ngOnInit(): Promise<void> {
    try {
      this.travel.set(await this.travels.getOne(this.data.id));
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudo cargar el viaje'));
    }
  }
}
