import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, map } from 'rxjs';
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
import { Role } from '../../models/user.model';
import { BadgeComponent } from '../../shared/badge';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog';
import { errorMessage } from '../../shared/error-message';
import { PageHeaderComponent } from '../../shared/page-header';
import { SPANISH_PAGINATOR } from '../../shared/paginator-intl';
import { CATALOGS, CatalogDef, ColumnDef } from './catalog-defs';
import { CatalogFormDialogComponent } from './catalog-form-dialog';

type Row = Record<string, any> & { id: number; idStatus: number };

/**
 * Lista de un catálogo (clientes, destinos, propietarios, operadores, unidades o tarifas).
 * La misma pantalla sirve a los seis: la ruta /catalogs/:name elige cuál.
 * El Auxiliar solo consulta; Administrador y Coordinador crean, editan, desactivan y eliminan.
 */
@Component({
  selector: 'app-catalog-list',
  templateUrl: './catalog-list.html',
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
  ],
})
export class CatalogListComponent {
  private readonly catalogs = inject(CatalogsService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly name = toSignal(inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('name') ?? '')), { initialValue: '' });

  /** Tiempo real: si otro usuario cambia un catálogo, se recarga. */
  private readonly live = inject(RealtimeService).watch(['catalogs'], () => void this.load());

  protected readonly def = computed<CatalogDef | null>(() => CATALOGS[this.name()] ?? null);
  protected readonly canEdit = computed(() => this.auth.hasRole(Role.Admin, Role.Coordinator));
  protected readonly rows = signal<Row[]>([]);
  protected readonly loading = signal(false);
  protected readonly page = signal(0);
  protected readonly size = signal(10);

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly statusControl = new FormControl(1, { nonNullable: true });

  protected readonly columnKeys = computed(() => [...(this.def()?.columns.map((c) => c.key) ?? []), 'status', ...(this.canEdit() ? ['actions'] : [])]);
  protected readonly pageRows = computed(() => this.rows().slice(this.page() * this.size(), (this.page() + 1) * this.size()));

  constructor() {
    // Al cambiar de catálogo se limpian los filtros y se vuelve a cargar.
    effect(() => {
      this.name();
      untracked(() => {
        this.searchControl.setValue('', { emitEvent: false });
        this.statusControl.setValue(1, { emitEvent: false });
        this.rows.set([]);
        this.page.set(0);
        void this.load();
      });
    });
    this.searchControl.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reloadFromStart());
    this.statusControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.reloadFromStart());
  }

  protected cell(column: ColumnDef, row: Row): string {
    const value = column.format ? column.format(row) : row[column.key];
    return value === null || value === undefined || value === '' ? '—' : String(value);
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
  }

  private reloadFromStart(): void {
    this.page.set(0);
    void this.load();
  }

  private async load(): Promise<void> {
    const def = this.def();
    if (!def) return;
    this.loading.set(true);
    try {
      const rows = await this.catalogs.getAll<Row>(def.path, { search: this.searchControl.value.trim(), status: this.statusControl.value });
      // Si cambió de catálogo mientras cargaba, esta respuesta ya no sirve.
      if (this.def() === def) this.rows.set(rows);
    } catch (error) {
      this.notify(errorMessage(error, `No se pudo cargar ${def.title.toLowerCase()}`));
    } finally {
      this.loading.set(false);
    }
  }

  protected openForm(row: Row | null): void {
    const def = this.def();
    if (!def) return;
    this.dialog
      .open(CatalogFormDialogComponent, { width: '560px', data: { def, row } })
      .afterClosed()
      .subscribe((saved?: boolean) => {
        if (!saved) return;
        this.notify(row ? 'Cambios guardados' : `${this.capitalize(def.article)} ${def.singular} se creó correctamente`);
        void this.load();
      });
  }

  protected toggleStatus(row: Row): void {
    const def = this.def();
    if (!def) return;
    const activate = row.idStatus !== 1;
    const name = def.rowName(row);
    this.confirm(
      activate ? `Activar ${def.singular}` : `Desactivar ${def.singular}`,
      activate
        ? `¿Activar ${def.article} ${def.singular} "${name}"? Volverá a aparecer en las listas de captura.`
        : `¿Desactivar ${def.article} ${def.singular} "${name}"? Ya no aparecerá al capturar viajes, pero sus registros anteriores se conservan.`,
      activate ? 'Activar' : 'Desactivar',
      async () => {
        await this.catalogs.setStatus(def.path, row.id, activate ? 1 : 2);
        this.notify(activate ? 'Activado' : 'Desactivado');
      },
    );
  }

  protected remove(row: Row): void {
    const def = this.def();
    if (!def) return;
    this.confirm(
      `Eliminar ${def.singular}`,
      `¿Eliminar ${def.article} ${def.singular} "${def.rowName(row)}"? Dejará de aparecer en el sistema. Los viajes y facturas que ya lo usan conservan su información.`,
      'Eliminar',
      async () => {
        await this.catalogs.setStatus(def.path, row.id, 3);
        this.notify('Eliminado');
      },
    );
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

  private capitalize(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 5000 });
  }
}
