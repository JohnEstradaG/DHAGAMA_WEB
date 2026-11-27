import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, map } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { CatalogsService } from '../../services/catalogs.service';
import { PayrollService } from '../../services/payroll.service';
import { RealtimeService } from '../../services/realtime.service';
import { Operator, Owner, PayrollPayment, PayrollType } from '../../models/business.model';
import { downloadText, toCsv } from '../../shared/csv';
import { errorMessage } from '../../shared/error-message';
import { formatDateTime, fullName, money, today } from '../../shared/format';
import { PageHeaderComponent } from '../../shared/page-header';
import { SPANISH_PAGINATOR } from '../../shared/paginator-intl';
import { StatCardComponent } from '../../shared/stat-card';
import { PaymentTravelsDialogComponent } from '../payroll/payment-travels-dialog';

interface Person {
  id: number;
  name: string;
}

/** Reporte de pagos a operadores (/reports/payments/driver) o a propietarios (/reports/payments/owner). */
@Component({
  selector: 'app-payments-report',
  templateUrl: './payments-report.html',
  providers: [SPANISH_PAGINATOR],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    PageHeaderComponent,
    StatCardComponent,
  ],
})
export class PaymentsReportComponent {
  private readonly payroll = inject(PayrollService);
  private readonly catalogs = inject(CatalogsService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly type = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((p): PayrollType => (p.get('type') === 'owner' ? 'owner' : 'driver'))),
    { initialValue: 'driver' as PayrollType },
  );

  /** Tiempo real: si se registra un pago, se recarga. */
  private readonly live = inject(RealtimeService).watch(['payroll'], () => void this.load());

  protected readonly money = money;
  protected readonly formatDateTime = formatDateTime;
  protected readonly columns = ['paidAt', 'person', 'travels', 'amount', 'actions'];

  protected readonly payments = signal<PayrollPayment[]>([]);
  protected readonly total = signal(0);
  protected readonly sumAmount = signal(0);
  protected readonly people = signal<Person[]>([]);
  protected readonly loading = signal(false);
  protected readonly exporting = signal(false);
  protected readonly page = signal(0);
  protected readonly size = signal(10);

  protected readonly filters = new FormGroup({
    idPerson: new FormControl(0, { nonNullable: true }),
    from: new FormControl(today().slice(0, 8) + '01', { nonNullable: true }),
    to: new FormControl(today(), { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      this.type();
      untracked(() => {
        this.payments.set([]);
        this.page.set(0);
        this.filters.patchValue({ idPerson: 0 }, { emitEvent: false });
        void this.loadPeople();
        void this.load();
      });
    });
    this.filters.valueChanges.pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.page.set(0);
      void this.load();
    });
  }

  protected rangeInvalid(): boolean {
    const { from, to } = this.filters.getRawValue();
    return !!from && !!to && from > to;
  }

  private async loadPeople(): Promise<void> {
    const type = this.type();
    try {
      const people =
        type === 'driver'
          ? (await this.catalogs.getAll<Operator>('operators', { status: 0 })).map((o) => ({ id: o.id, name: fullName(o.name, o.middleName, o.lastName) }))
          : (await this.catalogs.getAll<Owner>('owners', { status: 0 })).map((o) => ({ id: o.id, name: o.name }));
      if (this.type() === type) this.people.set(people);
    } catch {
      this.people.set([]);
    }
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
    void this.load();
  }

  private query() {
    const { idPerson, from, to } = this.filters.getRawValue();
    return { type: this.type(), idPerson, from, to };
  }

  private async load(): Promise<void> {
    if (this.rangeInvalid()) return;
    const type = this.type();
    this.loading.set(true);
    try {
      const result = await this.payroll.getPayments(this.page(), this.size(), this.query());
      if (this.type() !== type) return;
      this.payments.set(result.items);
      this.total.set(result.total);
      this.sumAmount.set(result.sumAmount);
    } catch (error) {
      this.notify(errorMessage(error, 'No se pudo cargar el reporte'));
    } finally {
      this.loading.set(false);
    }
  }

  protected openTravels(payment: PayrollPayment): void {
    this.dialog.open(PaymentTravelsDialogComponent, { width: '720px', data: { payment } });
  }

  /** Descarga todos los pagos del filtro actual (no solo la página que se ve). */
  protected async exportCsv(): Promise<void> {
    if (this.exporting() || this.rangeInvalid()) return;
    this.exporting.set(true);
    try {
      const all: PayrollPayment[] = [];
      for (let page = 0; ; page++) {
        const result = await this.payroll.getPayments(page, 500, this.query());
        all.push(...result.items);
        if (all.length >= result.total || result.items.length === 0) break;
      }
      const rows: (string | number)[][] = [
        ['Pago', 'Fecha', this.type() === 'driver' ? 'Operador' : 'Propietario', 'Viajes', 'Monto'],
        ...all.map((p) => [p.id, formatDateTime(p.paidAt), p.personName, p.travelsCount, p.amount]),
      ];
      downloadText(`pagos-${this.type() === 'driver' ? 'operadores' : 'propietarios'}-${today()}.csv`, toCsv(rows));
      this.notify(`Se exportaron ${all.length} pagos`);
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
