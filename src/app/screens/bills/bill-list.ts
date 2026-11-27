import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { debounceTime } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { BillsService, EMPTY_BILL_FILTERS } from '../../services/bills.service';
import { CatalogsService } from '../../services/catalogs.service';
import { RealtimeService } from '../../services/realtime.service';
import { BILL_STATUS, BILLING_TYPE_LABEL, Bill, BillFilters, Client } from '../../models/business.model';
import { BadgeComponent } from '../../shared/badge';
import { downloadText, toCsv } from '../../shared/csv';
import { errorMessage } from '../../shared/error-message';
import { formatDate, money, today } from '../../shared/format';
import { PageHeaderComponent } from '../../shared/page-header';
import { SPANISH_PAGINATOR } from '../../shared/paginator-intl';
import { StatCardComponent } from '../../shared/stat-card';
import { BillFormDialogComponent } from './bill-form-dialog';

/**
 * Facturas. La misma pantalla sirve de captura (/bills) y de reporte (/reports/bills):
 * en modo reporte hay rango de fechas, totales y exportación a CSV, y no se crean facturas.
 */
@Component({
  selector: 'app-bill-list',
  templateUrl: './bill-list.html',
  providers: [SPANISH_PAGINATOR],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    BadgeComponent,
    PageHeaderComponent,
    StatCardComponent,
  ],
})
export class BillListComponent implements OnInit {
  private readonly billsService = inject(BillsService);
  private readonly catalogs = inject(CatalogsService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  /** Tiempo real: si otro usuario cambia una factura, se recarga. */
  private readonly live = inject(RealtimeService).watch(['bills', 'catalogs'], () => void this.load());

  protected readonly report = !!inject(ActivatedRoute).snapshot.data['report'];
  protected readonly money = money;
  protected readonly formatDate = formatDate;
  protected readonly status = BILL_STATUS;
  protected readonly billingLabel: Record<string, string> = BILLING_TYPE_LABEL;
  protected readonly statuses = Object.entries(BILL_STATUS).map(([id, s]) => ({ id: Number(id), label: s.label }));
  protected readonly columns = ['invoiceNumber', 'client', 'type', 'invoiceDate', 'paymentDate', 'status', 'total', 'paid', 'balance'];

  protected readonly bills = signal<Bill[]>([]);
  protected readonly total = signal(0);
  protected readonly sums = signal({ total: 0, paid: 0, balance: 0 });
  protected readonly loading = signal(false);
  protected readonly exporting = signal(false);
  protected readonly page = signal(0);
  protected readonly size = signal(10);
  protected readonly clients = signal<Client[]>([]);

  protected readonly filters = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    idClient: new FormControl(0, { nonNullable: true }),
    idStatus: new FormControl(0, { nonNullable: true }),
    week: new FormControl('', { nonNullable: true }),
    from: new FormControl(this.report ? today().slice(0, 8) + '01' : '', { nonNullable: true }),
    to: new FormControl(this.report ? today() : '', { nonNullable: true }),
  });

  ngOnInit(): void {
    this.filters.valueChanges.pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.page.set(0);
      void this.load();
    });
    void this.load();
    this.catalogs
      .getAll<Client>('clients', { status: 0 })
      .then((clients) => this.clients.set(clients))
      .catch(() => undefined);
  }

  protected rangeInvalid(): boolean {
    const { from, to } = this.filters.getRawValue();
    return !!from && !!to && from > to;
  }

  protected clearFilters(): void {
    this.filters.reset({ ...EMPTY_BILL_FILTERS });
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
    void this.load();
  }

  private currentFilters(): BillFilters {
    const value = this.filters.getRawValue();
    return { ...value, search: value.search.trim(), week: value.week.trim() };
  }

  private async load(): Promise<void> {
    if (this.rangeInvalid()) return;
    this.loading.set(true);
    try {
      const result = await this.billsService.getPage(this.page(), this.size(), this.currentFilters());
      this.bills.set(result.items);
      this.total.set(result.total);
      this.sums.set(result.sums);
    } catch (error) {
      this.notify(errorMessage(error, 'No se pudo cargar la lista de facturas'));
    } finally {
      this.loading.set(false);
    }
  }

  protected openForm(): void {
    this.dialog
      .open(BillFormDialogComponent, { width: '600px', data: { bill: null } })
      .afterClosed()
      .subscribe((created?: Bill) => {
        if (!created) return;
        this.notify('Factura creada. Agrega los viajes que cubre.');
        void this.router.navigate(['/bills', created.id]);
      });
  }

  /** Descarga todas las facturas del filtro actual (no solo la página que se ve). */
  protected async exportCsv(): Promise<void> {
    if (this.exporting() || this.rangeInvalid()) return;
    this.exporting.set(true);
    try {
      const filters = this.currentFilters();
      const all: Bill[] = [];
      for (let page = 0; ; page++) {
        const result = await this.billsService.getPage(page, 500, filters);
        all.push(...result.items);
        if (all.length >= result.total || result.items.length === 0) break;
      }
      const rows: (string | number)[][] = [
        ['Factura', 'Cliente', 'Tipo', 'Semana', 'Fecha de factura', 'Contra-recibo', 'Fecha de pago', 'Estado', 'Viajes', 'Total', 'Abonado', 'Saldo'],
        ...all.map((b) => [
          b.invoiceNumber, b.clientName, BILLING_TYPE_LABEL[b.billingType], b.week ?? '', formatDate(b.invoiceDate), formatDate(b.counterReceiptDate),
          formatDate(b.paymentDate), BILL_STATUS[b.idStatus]?.label ?? '', b.travelsCount, b.total, b.paid, b.balance,
        ]),
      ];
      downloadText(`facturas-${today()}.csv`, toCsv(rows));
      this.notify(`Se exportaron ${all.length} facturas`);
    } catch (error) {
      this.notify(errorMessage(error, 'No se pudo exportar'));
    } finally {
      this.exporting.set(false);
    }
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 5000 });
  }
}
