import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BillsService } from '../../services/bills.service';
import { RealtimeService } from '../../services/realtime.service';
import { BILL_STATUS, Bill, ClientBalance } from '../../models/business.model';
import { BadgeComponent } from '../../shared/badge';
import { errorMessage } from '../../shared/error-message';
import { formatDate, money } from '../../shared/format';
import { PageHeaderComponent } from '../../shared/page-header';
import { StatCardComponent } from '../../shared/stat-card';

export interface ClientBillsDialogData {
  client: ClientBalance;
}

/** Facturas de un cliente, con enlace al detalle de cada una. */
@Component({
  selector: 'app-client-bills-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, RouterLink, BadgeComponent],
  template: `
    <h2 mat-dialog-title>Facturas de {{ data.client.clientName }}</h2>
    <mat-dialog-content>
      <div class="overflow-x-auto rounded-lg border border-outline-variant">
        <table class="w-full text-sm">
          <thead class="bg-surface-container text-left text-xs text-on-surface-variant">
            <tr>
              <th class="px-3 py-2">Factura</th>
              <th class="px-3 py-2">Fecha</th>
              <th class="px-3 py-2">Pago</th>
              <th class="px-3 py-2">Estado</th>
              <th class="px-3 py-2 text-right">Total</th>
              <th class="px-3 py-2 text-right">Saldo</th>
            </tr>
          </thead>
          <tbody>
            @for (bill of bills(); track bill.id) {
              <tr class="border-t border-outline-variant">
                <td class="px-3 py-2">
                  <a [routerLink]="['/bills', bill.id]" mat-dialog-close class="font-semibold text-brand-orange-dark no-underline hover:underline">{{ bill.invoiceNumber }}</a>
                </td>
                <td class="px-3 py-2 whitespace-nowrap">{{ formatDate(bill.invoiceDate) }}</td>
                <td class="px-3 py-2 whitespace-nowrap">{{ formatDate(bill.paymentDate) }}</td>
                <td class="px-3 py-2"><app-badge [tone]="status[bill.idStatus].tone">{{ status[bill.idStatus].label }}</app-badge></td>
                <td class="px-3 py-2 text-right tabular-nums">{{ money(bill.total) }}</td>
                <td class="px-3 py-2 text-right font-semibold tabular-nums">{{ money(bill.balance) }}</td>
              </tr>
            } @empty {
              <tr>
                <td class="px-3 py-8 text-center text-on-surface-variant" colspan="6">{{ loading() ? 'Cargando...' : 'Sin facturas.' }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cerrar</button>
    </mat-dialog-actions>
  `,
})
export class ClientBillsDialogComponent implements OnInit {
  protected readonly data = inject<ClientBillsDialogData>(MAT_DIALOG_DATA);
  private readonly billsService = inject(BillsService);
  protected readonly money = money;
  protected readonly formatDate = formatDate;
  protected readonly status = BILL_STATUS;
  protected readonly bills = signal<Bill[]>([]);
  protected readonly loading = signal(true);

  async ngOnInit(): Promise<void> {
    try {
      this.bills.set(await this.billsService.getClientBills(this.data.client.idClient));
    } finally {
      this.loading.set(false);
    }
  }
}

/** Reporte de saldo por cliente: facturas por vencer y vencidas que aún no se cobran completas. */
@Component({
  selector: 'app-clients-balance',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, PageHeaderComponent, StatCardComponent],
  template: `
    <app-page-header title="Saldo de clientes" subtitle="Lo que cada cliente debe en facturas por vencer y vencidas. Las facturas en estado Creada todavía no cuentan." />

    <div class="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
      <app-stat-card label="Clientes con saldo" [value]="rows().length.toString()" icon="groups" tone="orange" />
      <app-stat-card label="Facturas por cobrar" [value]="totalBills().toString()" icon="receipt_long" tone="blue" />
      <app-stat-card label="Saldo total" [value]="money(totalBalance())" icon="account_balance_wallet" tone="amber" valueTone="amber" />
    </div>

    <div class="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest transition-opacity" [class.opacity-60]="loading()">
      <table class="w-full text-sm">
        <thead class="bg-surface-container text-left text-xs text-on-surface-variant">
          <tr>
            <th class="px-4 py-3">Cliente</th>
            <th class="px-4 py-3 text-right">Facturas</th>
            <th class="px-4 py-3 text-right">Saldo</th>
            <th class="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.idClient) {
            <tr class="border-t border-outline-variant">
              <td class="px-4 py-3 font-medium">{{ row.clientName }}</td>
              <td class="px-4 py-3 text-right tabular-nums">{{ row.billsCount }}</td>
              <td class="px-4 py-3 text-right text-base font-semibold tabular-nums">{{ money(row.balance) }}</td>
              <td class="px-4 py-2 text-right">
                <button mat-button type="button" (click)="openBills(row)">Ver facturas</button>
              </td>
            </tr>
          } @empty {
            <tr>
              <td class="px-4 py-10 text-center text-on-surface-variant" colspan="4">{{ loading() ? 'Cargando...' : 'Ningún cliente tiene saldo pendiente.' }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class ClientsBalanceComponent implements OnInit {
  private readonly billsService = inject(BillsService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  /** Tiempo real: si cambia una factura, se recarga. */
  private readonly live = inject(RealtimeService).watch(['bills'], () => void this.load());

  protected readonly money = money;
  protected readonly rows = signal<ClientBalance[]>([]);
  protected readonly loading = signal(false);
  protected readonly totalBills = computed(() => this.rows().reduce((sum, r) => sum + r.billsCount, 0));
  protected readonly totalBalance = computed(() => this.rows().reduce((sum, r) => sum + r.balance, 0));

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.rows.set(await this.billsService.getClientsBalance());
    } catch (error) {
      this.snackBar.open(errorMessage(error, 'No se pudo cargar el reporte'), 'Cerrar', { duration: 5000 });
    } finally {
      this.loading.set(false);
    }
  }

  protected openBills(client: ClientBalance): void {
    this.dialog.open(ClientBillsDialogComponent, { width: '820px', data: { client } });
  }
}
