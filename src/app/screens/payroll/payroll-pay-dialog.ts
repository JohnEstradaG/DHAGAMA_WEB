import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PayrollService } from '../../services/payroll.service';
import { PAYROLL_TYPE_LABEL, PayrollPending, PayrollTravel, PayrollType } from '../../models/business.model';
import { errorMessage } from '../../shared/error-message';
import { AlertComponent } from '../../shared/alert';
import { formatDate, money } from '../../shared/format';

export interface PayrollPayDialogData {
  type: PayrollType;
  person: PayrollPending;
}

/**
 * Revisa los viajes pendientes de una persona y registra su pago. El pago cubre TODOS sus viajes pendientes,
 * por el total que muestra la lista; los de otras personas no se tocan.
 */
@Component({
  selector: 'app-payroll-pay-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, MatProgressSpinnerModule, AlertComponent],
  template: `
    <h2 mat-dialog-title>Pago a {{ data.person.personName }}</h2>
    <mat-dialog-content>
      <p class="mt-0 text-sm text-on-surface-variant">
        {{ typeLabel }} · {{ data.person.travelsCount }} viajes pendientes de pago.
        Al registrar el pago, todos estos viajes quedan como pagados.
      </p>
      @if (loading()) {
        <div class="flex justify-center py-8"><mat-progress-spinner mode="indeterminate" diameter="32" /></div>
      } @else {
        <div class="max-h-80 overflow-auto rounded-lg border border-outline-variant">
          <table class="w-full text-sm">
            <thead class="sticky top-0 bg-surface-container text-left text-xs text-on-surface-variant">
              <tr>
                <th class="px-3 py-2">Viaje</th>
                <th class="px-3 py-2">Entrega</th>
                <th class="px-3 py-2">Cliente</th>
                <th class="px-3 py-2">Tipo</th>
                <th class="px-3 py-2 text-right">Monto del viaje</th>
                <th class="px-3 py-2 text-right">A pagar</th>
              </tr>
            </thead>
            <tbody>
              @for (travel of travels(); track travel.id) {
                <tr class="border-t border-outline-variant">
                  <td class="px-3 py-2 font-semibold">#{{ travel.id }}</td>
                  <td class="px-3 py-2 whitespace-nowrap">{{ formatDate(travel.deliveryDate) }}</td>
                  <td class="px-3 py-2">{{ travel.clientName }}</td>
                  <td class="px-3 py-2">{{ travel.tripType === 'local' ? 'Local' : 'Foráneo' }}</td>
                  <td class="px-3 py-2 text-right tabular-nums">{{ money(travel.tripAmount) }}</td>
                  <td class="px-3 py-2 text-right font-semibold tabular-nums">{{ money(travel.pay) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <p class="mt-4 mb-0 flex items-baseline justify-between rounded-lg bg-brand-orange-soft px-4 py-3">
          <span class="font-semibold">Total a pagar</span>
          <strong class="text-xl tabular-nums">{{ money(data.person.amount) }}</strong>
        </p>
      }
      @if (errorText(); as message) {
        <app-alert>{{ message }}</app-alert>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cancelar</button>
      <button mat-flat-button type="button" [disabled]="loading() || saving() || travels().length === 0" (click)="pay()">
        @if (saving()) {
          <mat-progress-spinner mode="indeterminate" diameter="20" />
        } @else {
          Registrar pago de {{ money(data.person.amount) }}
        }
      </button>
    </mat-dialog-actions>
  `,
})
export class PayrollPayDialogComponent implements OnInit {
  protected readonly data = inject<PayrollPayDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<PayrollPayDialogComponent, boolean>>(MatDialogRef);
  private readonly payroll = inject(PayrollService);

  protected readonly money = money;
  protected readonly formatDate = formatDate;
  protected readonly typeLabel = PAYROLL_TYPE_LABEL[this.data.type];
  protected readonly travels = signal<PayrollTravel[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly errorText = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      this.travels.set(await this.payroll.getPersonTravels(this.data.type, this.data.person.idPerson, true));
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudieron cargar los viajes'));
    } finally {
      this.loading.set(false);
    }
  }

  protected async pay(): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.errorText.set(null);
    try {
      await this.payroll.pay(this.data.type, this.data.person.idPerson, this.data.person.amount);
      this.dialogRef.close(true);
    } catch (error) {
      // Lo más común: alguien más cambió los viajes (se agregó un gasto, otro usuario ya pagó). Hay que volver a revisar.
      this.errorText.set(`${errorMessage(error, 'No se pudo registrar el pago')} Cierra esta ventana y vuelve a abrirla para ver el monto actualizado.`);
      this.saving.set(false);
    }
  }
}
