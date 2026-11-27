import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Role, RoleModel, UserModel } from '../../models/user.model';
import { CreatedUser, UsersService } from '../../services/users.service';
import { errorMessage } from '../../shared/error-message';
import { AlertComponent } from '../../shared/alert';

export interface UserFormDialogData {
  /** Usuario a editar. Si es null, se crea uno nuevo. */
  user: UserModel | null;
  roles: RoleModel[];
  /** Si es el usuario en sesión, no puede cambiar su propio rol. */
  isSelf: boolean;
}

/** Al crear devuelve CreatedUser (con el resultado de la invitación); al editar, el usuario actualizado. */
export type UserFormDialogResult = { created: CreatedUser } | { updated: UserModel };

@Component({
  selector: 'app-user-form-dialog',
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
    <h2 mat-dialog-title>{{ data.user ? 'Editar usuario' : 'Nuevo usuario' }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
      <div class="flex flex-col gap-1 pt-2">
        <mat-form-field appearance="outline">
          <mat-label>Nombre</mat-label>
          <input matInput formControlName="name" autocomplete="off" required />
          @if (form.controls.name.invalid) {
            <mat-error>El nombre es obligatorio</mat-error>
          }
        </mat-form-field>

        <div class="grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-2">
          <mat-form-field appearance="outline">
            <mat-label>Apellido paterno</mat-label>
            <input matInput formControlName="firstName" autocomplete="off" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Apellido materno</mat-label>
            <input matInput formControlName="lastName" autocomplete="off" />
          </mat-form-field>
        </div>

        <mat-form-field appearance="outline">
          <mat-label>Correo electrónico</mat-label>
          <input matInput type="email" formControlName="email" autocomplete="off" required />
          @if (!data.user) {
            <mat-hint>Le llegará un correo para que defina su contraseña.</mat-hint>
          }
          @if (form.controls.email.invalid) {
            <mat-error>Ingresa un correo válido</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Rol</mat-label>
          <mat-select formControlName="idRole" required>
            @for (role of data.roles; track role.id) {
              <mat-option [value]="role.id">{{ role.name }}</mat-option>
            }
          </mat-select>
          @if (data.isSelf) {
            <mat-hint>No puedes cambiar tu propio rol</mat-hint>
          }
        </mat-form-field>

        @if (errorText(); as message) {
          <app-alert>{{ message }}</app-alert>
        }
        </div>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid || saving()">
          @if (saving()) {
            <mat-progress-spinner mode="indeterminate" diameter="20" />
          } @else {
            {{ data.user ? 'Guardar' : 'Crear y enviar invitación' }}
          }
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class UserFormDialogComponent {
  protected readonly data = inject<UserFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<UserFormDialogComponent, UserFormDialogResult>>(MatDialogRef);
  private readonly usersService = inject(UsersService);

  protected readonly saving = signal(false);
  protected readonly errorText = signal<string | null>(null);

  protected readonly form = new FormGroup({
    name: new FormControl(this.data.user?.name ?? '', { nonNullable: true, validators: [Validators.required, Validators.maxLength(255)] }),
    firstName: new FormControl(this.data.user?.firstName ?? '', { nonNullable: true }),
    lastName: new FormControl(this.data.user?.lastName ?? '', { nonNullable: true }),
    email: new FormControl(this.data.user?.email ?? '', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    idRole: new FormControl<number>(
      { value: this.data.user?.idRole ?? Role.Assistant, disabled: this.data.isSelf },
      { nonNullable: true, validators: [Validators.required] },
    ),
  });

  protected async save(): Promise<void> {
    if (this.form.invalid || this.saving()) return;

    this.saving.set(true);
    this.errorText.set(null);

    const raw = this.form.getRawValue();
    const value = {
      email: raw.email.trim(),
      name: raw.name.trim(),
      firstName: raw.firstName.trim() || null,
      lastName: raw.lastName.trim() || null,
      idRole: raw.idRole,
    };

    try {
      if (this.data.user) {
        this.dialogRef.close({ updated: await this.usersService.update(this.data.user.id, value) });
      } else {
        this.dialogRef.close({ created: await this.usersService.create(value) });
      }
    } catch (error) {
      this.errorText.set(errorMessage(error, 'No se pudo guardar el usuario'));
      this.saving.set(false);
    }
  }
}
