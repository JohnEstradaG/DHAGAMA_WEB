import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../../services/auth.service';
import { PASSWORD_HINT, PASSWORD_PATTERN } from '../../shared/error-message';
import { AlertComponent } from '../../shared/alert';

const passwordsMatch = (group: AbstractControl): ValidationErrors | null => {
  const next = group.get('newPassword')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return next && confirm && next !== confirm ? { mismatch: true } : null;
};

/** Cambio voluntario de contraseña desde el menú del usuario. */
@Component({
  selector: 'app-change-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    AlertComponent,
  ],
  template: `
    <section class="max-w-md">
      <h1 class="m-0 mb-1 text-2xl font-bold text-on-surface">Cambiar contraseña</h1>
      <p class="mb-4 text-on-surface-variant">Por seguridad, escribe tu contraseña actual. Se cerrarán tus sesiones en otros dispositivos.</p>

      <form [formGroup]="form" class="flex flex-col gap-2" (ngSubmit)="submit()" novalidate>
        <mat-form-field appearance="outline">
          <mat-label>Contraseña actual</mat-label>
          <input matInput type="password" formControlName="currentPassword" autocomplete="current-password" />
          @if (form.controls.currentPassword.hasError('required')) {
            <mat-error>Es obligatoria</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Nueva contraseña</mat-label>
          <input matInput type="password" formControlName="newPassword" autocomplete="new-password" />
          <mat-hint>{{ hint }}</mat-hint>
          @if (form.controls.newPassword.invalid) {
            <mat-error>{{ hint }}</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Confirmar nueva contraseña</mat-label>
          <input matInput type="password" formControlName="confirmPassword" autocomplete="new-password" />
          @if (form.controls.confirmPassword.hasError('required')) {
            <mat-error>Es obligatoria</mat-error>
          }
        </mat-form-field>
        @if (form.hasError('mismatch') && form.controls.confirmPassword.touched) {
          <app-alert>Las contraseñas no coinciden</app-alert>
        }

        @if (errorMessage(); as message) {
          <app-alert>{{ message }}</app-alert>
        }

        <div class="mt-2 flex justify-end gap-2">
          <a mat-button routerLink="/home">Cancelar</a>
          <button mat-flat-button type="submit" [disabled]="form.invalid || loading()">
            @if (loading()) {
              <mat-progress-spinner mode="indeterminate" diameter="20" />
            } @else {
              Guardar
            }
          </button>
        </div>
      </form>
    </section>
  `,
})
export class ChangePasswordComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly hint = PASSWORD_HINT;
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = new FormGroup(
    {
      currentPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      newPassword: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(PASSWORD_PATTERN)] }),
      confirmPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    },
    { validators: passwordsMatch },
  );

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.loading()) return;

    this.loading.set(true);
    this.errorMessage.set(null);

    const { currentPassword, newPassword } = this.form.getRawValue();
    const error = await this.auth.changePassword(currentPassword, newPassword);

    this.loading.set(false);
    if (error) {
      this.errorMessage.set(error);
      return;
    }
    this.snackBar.open('Contraseña actualizada', 'Cerrar', { duration: 4000 });
    await this.router.navigate(['/home']);
  }
}
