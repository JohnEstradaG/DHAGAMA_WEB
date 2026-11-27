import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { SettingsService } from '../../services/payroll.service';
import { Setting } from '../../models/business.model';
import { AlertComponent } from '../../shared/alert';
import { errorMessage } from '../../shared/error-message';
import { formatDateTime } from '../../shared/format';
import { PageHeaderComponent } from '../../shared/page-header';

interface SettingRow {
  setting: Setting;
  control: FormControl<number | null>;
  /** Las tasas se guardan como fracción (0.16) pero se capturan como porcentaje (16). */
  percent: boolean;
  saving: boolean;
}

const toDisplay = (setting: Setting, percent: boolean): number => (percent ? Math.round(setting.value * 10000) / 100 : setting.value);

/**
 * Parámetros de cálculo (IVA, retención, pago al operador foráneo, descuento al propietario foráneo).
 * Un cambio afecta a los viajes que se capturen después y a los pagos de nómina que aún no se hacen.
 * Los viajes ya capturados conservan su IVA y retención.
 */
@Component({
  selector: 'app-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, PageHeaderComponent, AlertComponent],
  template: `
    <app-page-header title="Parámetros" subtitle="Valores con los que se calculan los viajes y la nómina." />

    <app-alert type="info">
      Un cambio aplica a los viajes que se capturen desde ahora y a los pagos de nómina que todavía no se hacen. Los viajes ya capturados conservan su IVA y su retención.
    </app-alert>

    <div class="mt-4 grid max-w-3xl gap-3">
      @for (row of rows(); track row.setting.code) {
        <form
          class="flex flex-wrap items-start gap-x-4 gap-y-1 rounded-xl border border-outline-variant bg-surface-container-lowest p-4"
          (ngSubmit)="save(row)"
        >
          <div class="min-w-0 flex-[1_1_260px]">
            <p class="m-0 font-semibold">{{ row.setting.description }}</p>
            <p class="m-0 mt-1 text-xs text-on-surface-variant">Última actualización: {{ formatDateTime(row.setting.updatedAt) }}</p>
          </div>
          <mat-form-field appearance="outline" class="w-44">
            <mat-label>{{ row.percent ? 'Porcentaje' : 'Importe' }}</mat-label>
            <input matInput type="number" min="0" [max]="row.percent ? 100 : null" step="0.01" [formControl]="row.control" />
            <span matTextSuffix>{{ row.percent ? '%' : 'MXN' }}</span>
            @if (row.control.invalid) {
              <mat-error>Ingresa un valor entre 0 y {{ row.percent ? 100 : 'el máximo permitido' }}</mat-error>
            }
          </mat-form-field>
          <button mat-flat-button type="submit" class="mt-2" [disabled]="row.control.invalid || row.control.pristine || row.saving">
            @if (row.saving) {
              <mat-progress-spinner mode="indeterminate" diameter="20" />
            } @else {
              Guardar
            }
          </button>
        </form>
      } @empty {
        <p class="text-on-surface-variant">{{ loading() ? 'Cargando...' : 'No hay parámetros.' }}</p>
      }
    </div>
  `,
})
export class SettingsComponent implements OnInit {
  private readonly settings = inject(SettingsService);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly formatDateTime = formatDateTime;
  protected readonly rows = signal<SettingRow[]>([]);
  protected readonly loading = signal(true);

  async ngOnInit(): Promise<void> {
    try {
      const list = await this.settings.getAll();
      this.rows.set(list.map((setting) => this.toRow(setting)));
    } catch (error) {
      this.notify(errorMessage(error, 'No se pudieron cargar los parámetros'));
    } finally {
      this.loading.set(false);
    }
  }

  private toRow(setting: Setting): SettingRow {
    const percent = setting.code.endsWith('_rate');
    const control = new FormControl<number | null>(toDisplay(setting, percent), [Validators.required, Validators.min(0), ...(percent ? [Validators.max(100)] : [])]);
    return { setting, control, percent, saving: false };
  }

  protected async save(row: SettingRow): Promise<void> {
    if (row.control.invalid || row.saving) return;
    row.saving = true;
    this.rows.update((rows) => [...rows]);
    try {
      const entered = Number(row.control.value);
      const value = row.percent ? Math.round(entered * 100) / 10000 : entered;
      const updated = await this.settings.update(row.setting.code, value);
      row.setting = updated;
      row.control.reset(toDisplay(updated, row.percent));
      this.notify('Parámetro actualizado');
    } catch (error) {
      this.notify(errorMessage(error, 'No se pudo guardar el parámetro'));
    } finally {
      row.saving = false;
      this.rows.update((rows) => [...rows]);
    }
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 5000 });
  }
}
