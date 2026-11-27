import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { CatalogsService } from '../../services/catalogs.service';
import { errorMessage } from '../../shared/error-message';
import { AlertComponent } from '../../shared/alert';
import { CatalogDef, FieldDef, Option, OptionsSource } from './catalog-defs';
import { Client, Destination, Owner } from '../../models/business.model';

export interface CatalogFormDialogData {
  def: CatalogDef;
  /** Registro a editar. Si es null, se crea uno nuevo. */
  row: Record<string, unknown> | null;
}

@Component({
  selector: 'app-catalog-form-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatProgressSpinnerModule,
    AlertComponent,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.row ? 'Editar' : 'Nuevo' }} {{ data.def.singular }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        <div class="grid grid-cols-1 gap-x-3 gap-y-1 pt-2 sm:grid-cols-2">
          @for (field of data.def.fields; track field.key) {
            <mat-form-field appearance="outline" [class.sm:col-span-2]="field.full">
              <mat-label>{{ field.label }}</mat-label>
              @if (field.type === 'select') {
                <mat-select [formControlName]="field.key" [required]="!!field.required">
                  @for (option of optionsFor(field); track option.value) {
                    <mat-option [value]="option.value">{{ option.label }}</mat-option>
                  }
                </mat-select>
              } @else {
                <input
                  matInput
                  [formControlName]="field.key"
                  [type]="field.type"
                  [required]="!!field.required"
                  [attr.maxlength]="field.maxLength ?? null"
                  [attr.min]="field.min ?? null"
                  [attr.max]="field.max ?? null"
                  [attr.step]="field.step ?? null"
                  [class.uppercase]="field.upper"
                  autocomplete="off"
                />
              }
              @if (field.hint) {
                <mat-hint>{{ field.hint }}</mat-hint>
              }
              @if (form.controls[field.key].hasError('required')) {
                <mat-error>{{ field.label }} es obligatorio</mat-error>
              } @else if (form.controls[field.key].hasError('email')) {
                <mat-error>Ingresa un correo válido</mat-error>
              } @else if (form.controls[field.key].hasError('min') || form.controls[field.key].hasError('max')) {
                <mat-error>Debe estar entre {{ field.min ?? 0 }} y {{ field.max ?? 'el máximo permitido' }}</mat-error>
              }
            </mat-form-field>
          }
        </div>
        @if (errorText(); as message) {
          <app-alert>{{ message }}</app-alert>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid || saving() || loadingOptions()">
          @if (saving()) {
            <mat-progress-spinner mode="indeterminate" diameter="20" />
          } @else {
            Guardar
          }
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class CatalogFormDialogComponent implements OnInit {
  protected readonly data = inject<CatalogFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<CatalogFormDialogComponent, boolean>>(MatDialogRef);
  private readonly catalogs = inject(CatalogsService);

  protected readonly saving = signal(false);
  protected readonly loadingOptions = signal(true);
  protected readonly errorText = signal<string | null>(null);
  private readonly options = signal<Partial<Record<OptionsSource, Option[]>>>({});

  protected readonly form = new FormGroup(
    Object.fromEntries(this.data.def.fields.map((field) => [field.key, this.control(field)])) as Record<string, FormControl>,
  );

  private control(field: FieldDef): FormControl {
    const validators: ValidatorFn[] = [];
    if (field.required) validators.push(Validators.required);
    if (field.type === 'email') validators.push(Validators.email);
    if (field.type === 'number') {
      if (field.min !== undefined) validators.push(Validators.min(field.min));
      if (field.max !== undefined) validators.push(Validators.max(field.max));
    }
    const current = this.data.row?.[field.key];
    const empty = field.type === 'number' || field.type === 'select' ? null : '';
    return new FormControl(current ?? empty, validators);
  }

  protected optionsFor(field: FieldDef): Option[] {
    return field.options ?? (field.source ? (this.options()[field.source] ?? []) : []);
  }

  async ngOnInit(): Promise<void> {
    const sources = new Set(this.data.def.fields.map((f) => f.source).filter((s): s is OptionsSource => !!s));
    try {
      const loaded: Partial<Record<OptionsSource, Option[]>> = {};
      await Promise.all(
        [...sources].map(async (source) => {
          loaded[source] = await this.loadSource(source);
        }),
      );
      this.options.set(loaded);
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudieron cargar las listas del formulario'));
    } finally {
      this.loadingOptions.set(false);
    }
  }

  /** Solo registros activos, más el que ya tiene este registro (aunque se haya desactivado después). */
  private async loadSource(source: OptionsSource): Promise<Option[]> {
    switch (source) {
      case 'unitTypes':
        return (await this.catalogs.getLookups()).unitTypes.map((t) => ({ value: t.id, label: t.name }));
      case 'owners':
        return (await this.catalogs.getAll<Owner>('owners', { status: 1 })).map((o) => ({ value: o.id, label: o.name }));
      case 'clients':
        return (await this.catalogs.getAll<Client>('clients', { status: 1 })).map((c) => ({ value: c.id, label: c.name }));
      case 'deliveryDestinations':
        return (await this.catalogs.getAll<Destination>('destinations', { status: 1, type: 'delivery' })).map((d) => ({
          value: d.id,
          label: d.shortName,
        }));
    }
  }

  protected async save(): Promise<void> {
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    this.errorText.set(null);
    const raw = this.form.getRawValue() as Record<string, unknown>;
    const body = Object.fromEntries(
      this.data.def.fields.map((field) => {
        let value = raw[field.key];
        if (typeof value === 'string') {
          value = value.trim();
          if (field.upper) value = (value as string).toUpperCase();
        }
        return [field.key, value];
      }),
    );
    try {
      const id = this.data.row?.['id'] as number | undefined;
      if (id) await this.catalogs.update(this.data.def.path, id, body);
      else await this.catalogs.create(this.data.def.path, body);
      this.dialogRef.close(true);
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudo guardar'));
      this.saving.set(false);
    }
  }
}
