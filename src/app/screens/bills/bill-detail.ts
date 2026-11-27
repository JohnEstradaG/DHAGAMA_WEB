import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { BillsService } from '../../services/bills.service';
import { RealtimeService } from '../../services/realtime.service';
import { BILL_STATUS, BILLING_TYPE_LABEL, Bill } from '../../models/business.model';
import { BadgeComponent } from '../../shared/badge';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog';
import { errorMessage } from '../../shared/error-message';
import { formatDate, formatDateTime, money } from '../../shared/format';
import { PageHeaderComponent } from '../../shared/page-header';
import { StatCardComponent } from '../../shared/stat-card';
import { BillAddTravelsDialogComponent } from './bill-add-travels-dialog';
import { BillFormDialogComponent } from './bill-form-dialog';
import { BillPaymentDialogComponent } from './bill-payment-dialog';

/**
 * Detalle de una factura: totales, viajes asignados y abonos.
 * Estados: Creada (se agregan y quitan viajes) → Por vencer → Vencida o Pagada. Cancelar libera los viajes.
 */
@Component({
  selector: 'app-bill-detail',
  templateUrl: './bill-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatButtonModule, MatIconModule, MatTooltipModule, BadgeComponent, PageHeaderComponent, StatCardComponent],
})
export class BillDetailComponent {
  private readonly bills = inject(BillsService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => Number(p.get('id')))), { initialValue: 0 });

  /** Tiempo real: si otro usuario cambia esta factura o sus viajes, se recarga. */
  private readonly live = inject(RealtimeService).watch(['bills', 'travels'], () => void this.load());

  protected readonly money = money;
  protected readonly formatDate = formatDate;
  protected readonly formatDateTime = formatDateTime;
  protected readonly billingLabel = BILLING_TYPE_LABEL;
  protected readonly statusMap = BILL_STATUS;

  protected readonly bill = signal<Bill | null>(null);
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);

  protected readonly status = computed(() => BILL_STATUS[this.bill()?.idStatus ?? 1]);
  /** Agregar y quitar viajes solo se puede mientras la factura está Creada. */
  protected readonly editable = computed(() => this.bill()?.storedStatus === 1);
  protected readonly cancelled = computed(() => this.bill()?.idStatus === 5);
  protected readonly canPay = computed(() => !this.cancelled() && (this.bill()?.balance ?? 0) > 0);

  constructor() {
    effect(() => {
      if (this.id()) untracked(() => void this.load());
    });
  }

  private async load(): Promise<void> {
    const id = this.id();
    if (!id) return;
    try {
      this.bill.set(await this.bills.getOne(id));
      this.notFound.set(false);
    } catch (error) {
      if ((error as { status?: number }).status === 404) this.notFound.set(true);
      else this.notify(errorMessage(error, 'No se pudo cargar la factura'));
    } finally {
      this.loading.set(false);
    }
  }

  protected edit(): void {
    const bill = this.bill();
    if (!bill) return;
    this.dialog
      .open(BillFormDialogComponent, { width: '600px', data: { bill } })
      .afterClosed()
      .subscribe((saved?: Bill) => {
        if (!saved) return;
        this.notify('Factura actualizada');
        void this.load();
      });
  }

  protected addTravels(): void {
    const bill = this.bill();
    if (!bill) return;
    this.dialog
      .open(BillAddTravelsDialogComponent, { width: '640px', data: { bill } })
      .afterClosed()
      .subscribe((added?: boolean) => {
        if (!added) return;
        this.notify('Viajes agregados a la factura');
        void this.load();
      });
  }

  protected removeTravel(idTravel: number): void {
    const bill = this.bill();
    if (!bill) return;
    this.confirm('Quitar viaje', `¿Quitar el viaje ${idTravel} de la factura? Regresará a Foliado y quedará disponible para otra factura.`, 'Quitar', async () => {
      await this.bills.removeTravel(bill.id, idTravel);
      this.notify('Viaje quitado');
    });
  }

  protected markDue(): void {
    const bill = this.bill();
    if (!bill) return;
    this.confirm(
      'Marcar como por vencer',
      'La factura queda lista para cobrarse. Después ya no se podrán agregar ni quitar viajes.',
      'Marcar',
      async () => {
        await this.bills.markDue(bill.id);
        this.notify('Factura marcada como por vencer');
      },
    );
  }

  protected cancel(): void {
    const bill = this.bill();
    if (!bill) return;
    this.confirm(
      'Cancelar factura',
      `¿Cancelar la factura ${bill.invoiceNumber}? Sus viajes regresan a Foliado y quedan libres para otra factura. Esta acción no se puede deshacer.`,
      'Cancelar factura',
      async () => {
        await this.bills.cancel(bill.id);
        this.notify('Factura cancelada');
      },
    );
  }

  protected addPayment(): void {
    const bill = this.bill();
    if (!bill) return;
    this.dialog
      .open(BillPaymentDialogComponent, { width: '460px', data: { bill } })
      .afterClosed()
      .subscribe((updated?: Bill) => {
        if (!updated) return;
        this.notify('Abono registrado');
        void this.load();
      });
  }

  protected back(): void {
    void this.router.navigate(['/bills']);
  }

  private confirm(title: string, message: string, confirmLabel: string, action: () => Promise<void>): void {
    this.dialog
      .open(ConfirmDialogComponent, { width: '460px', data: { title, message, confirmLabel } })
      .afterClosed()
      .subscribe(async (confirmed?: boolean) => {
        if (!confirmed) return;
        try {
          await action();
          void this.load();
        } catch (error) {
          this.notify(errorMessage(error, 'No se pudo completar la acción'));
        }
      });
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 5000 });
  }
}
