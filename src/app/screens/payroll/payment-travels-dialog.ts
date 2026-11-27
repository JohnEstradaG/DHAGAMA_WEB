import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PayrollService } from '../../services/payroll.service';
import { PayrollPayment, PayrollTravel } from '../../models/business.model';
import { errorMessage } from '../../shared/error-message';
import { AlertComponent } from '../../shared/alert';
import { formatDate, formatDateTime, money } from '../../shared/format';

export interface PaymentTravelsDialogData {
  payment: PayrollPayment;
}

/** Viajes que cubrió un pago de nómina, con lo que se pagó por cada uno. */
@Component({
  selector: 'app-payment-travels-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, MatProgressSpinnerModule, AlertComponent],
  template: `
    <h2 mat-dialog-title>Pago a {{ data.payment.personName }}</h2>
    <mat-dialog-content>
      <p class="mt-0 text-sm text-on-surface-variant">
        {{ formatDateTime(data.payment.paidAt) }} · {{ data.payment.travelsCount }} viajes · Total
        <strong class="text-on-surface">{{ money(data.payment.amount) }}</strong>
      </p>
      @if (loading()) {
        <div class="flex justify-center py-8"><mat-progress-spinner mode="indeterminate" diameter="32" /></div>
      } @else {
        <div class="max-h-96 overflow-auto rounded-lg border border-outline-variant">
          <table class="w-full text-sm">
            <thead class="sticky top-0 bg-surface-container text-left text-xs text-on-surface-variant">
              <tr>
                <th class="px-3 py-2">Viaje</th>
                <th class="px-3 py-2">Entrega</th>
                <th class="px-3 py-2">Cliente</th>
                <th class="px-3 py-2">Unidad</th>
                <th class="px-3 py-2 text-right">Pagado</th>
              </tr>
            </thead>
            <tbody>
              @for (travel of travels(); track travel.id) {
                <tr class="border-t border-outline-variant">
                  <td class="px-3 py-2 font-semibold">#{{ travel.id }}</td>
                  <td class="px-3 py-2 whitespace-nowrap">{{ formatDate(travel.deliveryDate) }}</td>
                  <td class="px-3 py-2">{{ travel.clientName }}</td>
                  <td class="px-3 py-2">{{ travel.unitPlates }}</td>
                  <td class="px-3 py-2 text-right font-semibold tabular-nums">{{ money(travel.paidAmount ?? 0) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
      @if (errorText(); as message) {
        <app-alert>{{ message }}</app-alert>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cerrar</button>
    </mat-dialog-actions>
  `,
})
export class PaymentTravelsDialogComponent implements OnInit {
  protected readonly data = inject<PaymentTravelsDialogData>(MAT_DIALOG_DATA);
  private readonly payroll = inject(PayrollService);

  protected readonly money = money;
  protected readonly formatDate = formatDate;
  protected readonly formatDateTime = formatDateTime;
  protected readonly travels = signal<PayrollTravel[]>([]);
  protected readonly loading = signal(true);
  protected readonly errorText = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      this.travels.set(await this.payroll.getPaymentTravels(this.data.payment.id));
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudieron cargar los viajes del pago'));
    } finally {
      this.loading.set(false);
    }
  }
}
