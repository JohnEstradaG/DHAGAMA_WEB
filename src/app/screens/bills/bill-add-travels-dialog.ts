import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { BillsService } from '../../services/bills.service';
import { Bill, Travel } from '../../models/business.model';
import { errorMessage } from '../../shared/error-message';
import { AlertComponent } from '../../shared/alert';
import { formatDate, money } from '../../shared/format';

export interface BillAddTravelsDialogData {
  bill: Bill;
}

/** Elige viajes foliados del mismo cliente para asignarlos a la factura. */
@Component({
  selector: 'app-bill-add-travels-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, MatCheckboxModule, MatProgressSpinnerModule, AlertComponent],
  template: `
    <h2 mat-dialog-title>Agregar viajes a la factura {{ data.bill.invoiceNumber }}</h2>
    <mat-dialog-content>
      <p class="mt-0 text-sm text-on-surface-variant">
        Viajes foliados de {{ data.bill.clientName }} que todavía no están en otra factura.
        Al agregarlos pasan a {{ data.bill.billingType === 'billable' ? 'Facturado' : 'No se factura' }}.
      </p>
      @if (loading()) {
        <div class="flex justify-center py-8"><mat-progress-spinner mode="indeterminate" diameter="32" /></div>
      } @else if (travels().length === 0) {
        <app-alert type="info">No hay viajes foliados disponibles para este cliente.</app-alert>
      } @else {
        <div class="overflow-hidden rounded-lg border border-outline-variant">
          <label class="flex items-center gap-3 border-b border-outline-variant bg-surface-container px-3 py-1 text-sm font-semibold">
            <mat-checkbox [checked]="allSelected()" [indeterminate]="selected().size > 0 && !allSelected()" (change)="toggleAll($event.checked)">
              Seleccionar todos ({{ travels().length }})
            </mat-checkbox>
          </label>
          <ul class="m-0 max-h-80 list-none overflow-y-auto p-0">
            @for (travel of travels(); track travel.id) {
              <li class="flex items-center gap-3 border-b border-outline-variant px-3 py-1 last:border-b-0">
                <mat-checkbox [checked]="selected().has(travel.id)" (change)="toggle(travel.id, $event.checked)" />
                <div class="min-w-0 flex-1 text-sm">
                  <p class="m-0 font-medium">
                    #{{ travel.id }} · Folio {{ travel.invoiceFolio }} · {{ travel.unitPlates }}
                  </p>
                  <p class="m-0 truncate text-xs text-on-surface-variant">
                    {{ formatDate(travel.deliveryDate) }} · {{ travel.deliveryDestinationName }} · {{ travel.operatorName }}
                  </p>
                </div>
                <span class="text-sm font-semibold tabular-nums">{{ money(travel.total) }}</span>
              </li>
            }
          </ul>
        </div>
        <p class="mt-3 mb-0 text-right text-sm">
          {{ selected().size }} seleccionados · <strong>{{ money(selectedTotal()) }}</strong>
        </p>
      }
      @if (errorText(); as message) {
        <app-alert>{{ message }}</app-alert>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" [mat-dialog-close]="added() > 0">Cancelar</button>
      <button mat-flat-button type="button" [disabled]="selected().size === 0 || saving()" (click)="save()">
        @if (saving()) {
          <mat-progress-spinner mode="indeterminate" diameter="20" />
        } @else {
          Agregar {{ selected().size || '' }}
        }
      </button>
    </mat-dialog-actions>
  `,
})
export class BillAddTravelsDialogComponent implements OnInit {
  protected readonly data = inject<BillAddTravelsDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<BillAddTravelsDialogComponent, boolean>>(MatDialogRef);
  private readonly bills = inject(BillsService);

  protected readonly money = money;
  protected readonly formatDate = formatDate;
  protected readonly travels = signal<Travel[]>([]);
  protected readonly selected = signal<Set<number>>(new Set());
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly added = signal(0);
  protected readonly errorText = signal<string | null>(null);

  protected readonly allSelected = computed(() => this.travels().length > 0 && this.selected().size === this.travels().length);
  protected readonly selectedTotal = computed(() => this.travels().filter((t) => this.selected().has(t.id)).reduce((sum, t) => sum + t.total, 0));

  async ngOnInit(): Promise<void> {
    try {
      this.travels.set(await this.bills.getAvailableTravels(this.data.bill.id));
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudieron cargar los viajes disponibles'));
    } finally {
      this.loading.set(false);
    }
  }

  protected toggle(id: number, checked: boolean): void {
    const next = new Set(this.selected());
    if (checked) next.add(id);
    else next.delete(id);
    this.selected.set(next);
  }

  protected toggleAll(checked: boolean): void {
    this.selected.set(checked ? new Set(this.travels().map((t) => t.id)) : new Set());
  }

  /** Los viajes se agregan uno por uno. Si alguno falla, se avisa cuántos sí se agregaron. */
  protected async save(): Promise<void> {
    if (this.saving() || this.selected().size === 0) return;
    this.saving.set(true);
    this.errorText.set(null);
    let done = 0;
    try {
      for (const id of this.selected()) {
        await this.bills.addTravel(this.data.bill.id, id);
        done++;
        this.added.set(done);
      }
      this.dialogRef.close(true);
    } catch (error) {
      this.errorText.set(
        `${done > 0 ? `Se agregaron ${done} viajes, pero se detuvo: ` : ''}${errorMessage(error, 'No se pudo agregar el viaje')}`,
      );
      this.saving.set(false);
      // Los que sí se agregaron ya no están disponibles.
      try {
        this.travels.set(await this.bills.getAvailableTravels(this.data.bill.id));
        this.selected.set(new Set());
      } catch {
        // Se queda la lista anterior.
      }
    }
  }
}
