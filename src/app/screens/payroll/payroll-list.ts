import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { PayrollService } from '../../services/payroll.service';
import { RealtimeService } from '../../services/realtime.service';
import { PAYROLL_TYPE_LABEL, PayrollPending, PayrollType } from '../../models/business.model';
import { errorMessage } from '../../shared/error-message';
import { money } from '../../shared/format';
import { PageHeaderComponent } from '../../shared/page-header';
import { StatCardComponent } from '../../shared/stat-card';
import { PayrollPayDialogComponent } from './payroll-pay-dialog';

/**
 * Nómina pendiente de operadores (/payroll/driver) o de propietarios (/payroll/owner).
 * Muestra lo que se debe a cada persona por los viajes foliados o facturados que aún no se le pagan.
 */
@Component({
  selector: 'app-payroll-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, PageHeaderComponent, StatCardComponent],
  template: `
    <app-page-header
      [title]="type() === 'driver' ? 'Nómina de operadores' : 'Nómina de propietarios'"
      [subtitle]="
        type() === 'driver'
          ? 'Pago pendiente a cada operador por sus viajes foliados o facturados.'
          : 'Pago pendiente a cada propietario por los viajes de sus unidades.'
      "
    />

    <div class="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
      <app-stat-card [label]="type() === 'driver' ? 'Operadores con pago pendiente' : 'Propietarios con pago pendiente'" [value]="rows().length.toString()" icon="groups" tone="orange" />
      <app-stat-card label="Viajes pendientes" [value]="totalTravels().toString()" icon="local_shipping" tone="blue" />
      <app-stat-card label="Total por pagar" [value]="money(totalAmount())" icon="payments" tone="green" valueTone="green" />
    </div>

    <div class="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest transition-opacity" [class.opacity-60]="loading()">
      <table class="w-full text-sm">
        <thead class="bg-surface-container text-left text-xs text-on-surface-variant">
          <tr>
            <th class="px-4 py-3">{{ type() === 'driver' ? 'Operador' : 'Propietario' }}</th>
            <th class="px-4 py-3 text-right">Viajes</th>
            <th class="px-4 py-3 text-right">Por pagar</th>
            <th class="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.idPerson) {
            <tr class="border-t border-outline-variant">
              <td class="px-4 py-3 font-medium">{{ row.personName }}</td>
              <td class="px-4 py-3 text-right tabular-nums">{{ row.travelsCount }}</td>
              <td class="px-4 py-3 text-right text-base font-semibold tabular-nums">{{ money(row.amount) }}</td>
              <td class="px-4 py-2 text-right">
                <button mat-flat-button type="button" (click)="openPay(row)">
                  <mat-icon>payments</mat-icon>
                  Revisar y pagar
                </button>
              </td>
            </tr>
          } @empty {
            <tr>
              <td class="px-4 py-10 text-center text-on-surface-variant" colspan="4">
                {{ loading() ? 'Cargando...' : 'No hay pagos pendientes.' }}
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class PayrollListComponent {
  private readonly payroll = inject(PayrollService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly type = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p): PayrollType => (p.get('type') === 'owner' ? 'owner' : 'driver'))),
    { initialValue: 'driver' as PayrollType },
  );

  /** Tiempo real: si cambian viajes (gastos, facturas) o se paga a alguien más, se recarga. */
  private readonly live = inject(RealtimeService).watch(['travels', 'payroll', 'catalogs'], () => void this.load());

  protected readonly money = money;
  protected readonly typeLabel = PAYROLL_TYPE_LABEL;
  protected readonly rows = signal<PayrollPending[]>([]);
  protected readonly loading = signal(false);
  protected readonly totalTravels = computed(() => this.rows().reduce((sum, r) => sum + r.travelsCount, 0));
  protected readonly totalAmount = computed(() => this.rows().reduce((sum, r) => sum + r.amount, 0));

  constructor() {
    effect(() => {
      this.type();
      untracked(() => {
        this.rows.set([]);
        void this.load();
      });
    });
  }

  private async load(): Promise<void> {
    const type = this.type();
    this.loading.set(true);
    try {
      const rows = await this.payroll.getPending(type);
      if (this.type() === type) this.rows.set(rows);
    } catch (error) {
      this.notify(errorMessage(error, 'No se pudo cargar la nómina'));
    } finally {
      this.loading.set(false);
    }
  }

  protected openPay(person: PayrollPending): void {
    this.dialog
      .open(PayrollPayDialogComponent, { width: '780px', data: { type: this.type(), person } })
      .afterClosed()
      .subscribe((paid?: boolean) => {
        if (paid) this.notify(`Pago registrado a ${person.personName}`);
        void this.load();
      });
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 5000 });
  }
}
