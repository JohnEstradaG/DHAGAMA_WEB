import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { debounceTime } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../services/auth.service';
import { CatalogsService } from '../../services/catalogs.service';
import { RealtimeService } from '../../services/realtime.service';
import { EMPTY_TRAVEL_FILTERS, TravelsService } from '../../services/travels.service';
import { Role } from '../../models/user.model';
import { Client, Destination, Operator, TRAVEL_STATUS, TRIP_TYPE_LABEL, Travel, TravelFilters, Unit } from '../../models/business.model';
import { BadgeComponent } from '../../shared/badge';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog';
import { downloadText, toCsv } from '../../shared/csv';
import { errorMessage } from '../../shared/error-message';
import { formatDate, fullName, monthName, MONTHS, money, today } from '../../shared/format';
import { PageHeaderComponent } from '../../shared/page-header';
import { SPANISH_PAGINATOR } from '../../shared/paginator-intl';
import { StatCardComponent } from '../../shared/stat-card';
import { TravelDetailDialogComponent } from './travel-detail-dialog';
import { TravelExpenseDialogComponent } from './travel-expense-dialog';
import { TravelFolioDialogComponent } from './travel-folio-dialog';
import { TravelFormDialogComponent } from './travel-form-dialog';

/**
 * Viajes. La misma pantalla sirve de captura (/travels) y de reporte (/reports/travels).
 * En modo reporte hay más filtros, rango de fechas, totales y exportación a CSV, y no hay acciones.
 */
@Component({
  selector: 'app-travel-list',
  templateUrl: './travel-list.html',
  providers: [SPANISH_PAGINATOR],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatMenuModule,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTooltipModule,
    BadgeComponent,
    PageHeaderComponent,
    StatCardComponent,
  ],
})
export class TravelListComponent implements OnInit {
  private readonly travelsService = inject(TravelsService);
  private readonly catalogs = inject(CatalogsService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  /** Tiempo real: si otro usuario captura, folia o factura un viaje, se recarga. */
  private readonly live = inject(RealtimeService).watch(['travels', 'catalogs'], () => void this.load());

  protected readonly report = !!inject(ActivatedRoute).snapshot.data['report'];
  protected readonly money = money;
  protected readonly formatDate = formatDate;
  protected readonly monthName = monthName;
  protected readonly status = TRAVEL_STATUS;
  protected readonly tripLabel: Record<string, string> = TRIP_TYPE_LABEL;
  protected readonly months = MONTHS.map((label, i) => ({ value: i + 1, label }));
  protected readonly statuses = Object.entries(TRAVEL_STATUS).map(([id, s]) => ({ id: Number(id), label: s.label }));

  protected readonly canManage = computed(() => this.auth.hasRole(Role.Admin, Role.Coordinator));
  protected readonly isAdmin = computed(() => this.auth.hasRole(Role.Admin));

  protected readonly columns = this.report
    ? ['id', 'date', 'client', 'unit', 'operator', 'destination', 'tripType', 'period', 'status', 'tripTotal', 'expenses', 'total']
    : ['id', 'date', 'client', 'unit', 'operator', 'destination', 'status', 'total', 'actions'];

  protected readonly travels = signal<Travel[]>([]);
  protected readonly total = signal(0);
  protected readonly sums = signal({ tripTotal: 0, expensesTotal: 0, total: 0 });
  protected readonly loading = signal(false);
  protected readonly exporting = signal(false);
  protected readonly page = signal(0);
  protected readonly size = signal(10);

  protected readonly clients = signal<Client[]>([]);
  protected readonly units = signal<Unit[]>([]);
  protected readonly operators = signal<Operator[]>([]);
  protected readonly destinations = signal<Destination[]>([]);

  protected readonly filters = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    idTravelStatus: new FormControl(0, { nonNullable: true }),
    idClient: new FormControl(0, { nonNullable: true }),
    idUnit: new FormControl(0, { nonNullable: true }),
    idDeliveryDestination: new FormControl(0, { nonNullable: true }),
    idOperator: new FormControl(0, { nonNullable: true }),
    periodMonth: new FormControl(0, { nonNullable: true }),
    from: new FormControl(this.report ? today().slice(0, 8) + '01' : '', { nonNullable: true }),
    to: new FormControl(this.report ? today() : '', { nonNullable: true }),
  });

  ngOnInit(): void {
    this.filters.valueChanges.pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.page.set(0);
      void this.load();
    });
    void this.load();
    void this.loadFilterLists();
  }

  protected operatorName(operator: Operator): string {
    return fullName(operator.name, operator.middleName, operator.lastName);
  }

  protected rangeInvalid(): boolean {
    const { from, to } = this.filters.getRawValue();
    return !!from && !!to && from > to;
  }

  protected clearFilters(): void {
    this.filters.reset({ ...EMPTY_TRAVEL_FILTERS });
  }

  private async loadFilterLists(): Promise<void> {
    try {
      const [clients, units, operators, destinations] = await Promise.all([
        this.catalogs.getAll<Client>('clients', { status: 0 }),
        this.catalogs.getAll<Unit>('units', { status: 0 }),
        this.catalogs.getAll<Operator>('operators', { status: 0 }),
        this.catalogs.getAll<Destination>('destinations', { status: 0, type: 'delivery' }),
      ]);
      this.clients.set(clients);
      this.units.set(units);
      this.operators.set(operators);
      this.destinations.set(destinations);
    } catch {
      // Los filtros por lista quedan vacíos; la búsqueda por texto sigue funcionando.
    }
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
    void this.load();
  }

  private async load(): Promise<void> {
    if (this.rangeInvalid()) return;
    this.loading.set(true);
    try {
      const result = await this.travelsService.getPage(this.page(), this.size(), this.currentFilters());
      this.travels.set(result.items);
      this.total.set(result.total);
      this.sums.set(result.sums);
    } catch (error) {
      this.notify(errorMessage(error, 'No se pudo cargar la lista de viajes'));
    } finally {
      this.loading.set(false);
    }
  }

  private currentFilters(): TravelFilters {
    const value = this.filters.getRawValue();
    return { ...value, search: value.search.trim() };
  }

  // ---------------------------------------------------------------- acciones

  protected canEdit(travel: Travel): boolean {
    return travel.idTravelStatus === 1;
  }

  protected openForm(travel: Travel | null): void {
    this.dialog
      .open(TravelFormDialogComponent, { width: '640px', data: { travel } })
      .afterClosed()
      .subscribe((saved?: boolean) => {
        if (!saved) return;
        this.notify(travel ? 'Viaje actualizado' : 'Viaje capturado');
        void this.load();
      });
  }

  protected openDetail(travel: Travel): void {
    this.dialog.open(TravelDetailDialogComponent, { width: '760px', data: { id: travel.id } });
  }

  protected openExpenses(travel: Travel): void {
    this.dialog
      .open(TravelExpenseDialogComponent, { width: '720px', data: { travel } })
      .afterClosed()
      .subscribe((changed?: boolean) => {
        if (changed) void this.load();
      });
  }

  protected openFolio(travel: Travel): void {
    this.dialog
      .open(TravelFolioDialogComponent, { width: '460px', data: { travel } })
      .afterClosed()
      .subscribe((saved?: boolean) => {
        if (!saved) return;
        this.notify('Viaje foliado');
        void this.load();
      });
  }

  protected remove(travel: Travel): void {
    this.dialog
      .open(ConfirmDialogComponent, {
        width: '460px',
        data: {
          title: 'Eliminar viaje',
          message: `¿Eliminar el viaje ${travel.id} de ${travel.clientName} (${travel.unitPlates})? Se eliminan también sus gastos. Esta acción no se puede deshacer.`,
          confirmLabel: 'Eliminar',
        },
      })
      .afterClosed()
      .subscribe(async (confirmed?: boolean) => {
        if (!confirmed) return;
        try {
          await this.travelsService.remove(travel.id);
          this.notify('Viaje eliminado');
          void this.load();
        } catch (error) {
          this.notify(errorMessage(error, 'No se pudo eliminar el viaje'));
        }
      });
  }

  /** Descarga todos los viajes del filtro actual (no solo la página que se ve). */
  protected async exportCsv(): Promise<void> {
    if (this.exporting() || this.rangeInvalid()) return;
    this.exporting.set(true);
    try {
      const filters = this.currentFilters();
      const all: Travel[] = [];
      for (let page = 0; ; page++) {
        const result = await this.travelsService.getPage(page, 500, filters);
        all.push(...result.items);
        if (all.length >= result.total || result.items.length === 0) break;
      }
      const rows: (string | number)[][] = [
        ['Viaje', 'Folio', 'Fecha de entrega', 'Cliente', 'Unidad', 'Operador', 'Propietario', 'Destino de carga', 'Destino de entrega', 'Tipo', 'Periodo', 'Estado',
          'Monto del viaje', 'IVA', 'Retención', 'Gastos', 'Total', 'Factura'],
        ...all.map((t) => [
          t.id, t.invoiceFolio ?? '', formatDate(t.deliveryDate), t.clientName, t.unitPlates, t.operatorName, t.ownerName, t.loadDestinationName,
          t.deliveryDestinationName, TRIP_TYPE_LABEL[t.tripType], monthName(t.periodMonth), TRAVEL_STATUS[t.idTravelStatus]?.label ?? '',
          t.tripAmount, t.iva, t.retention, t.expensesTotal, t.total, t.billInvoiceNumber ?? '',
        ]),
      ];
      downloadText(`viajes-${today()}.csv`, toCsv(rows));
      this.notify(`Se exportaron ${all.length} viajes`);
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
