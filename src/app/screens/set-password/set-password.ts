import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AccessLinkInfo } from '../../models/user.model';
import { AuthService } from '../../services/auth.service';
import { AlertComponent } from '../../shared/alert';
import { AuthCardComponent } from '../../shared/auth-card';
import { PASSWORD_HINT, PASSWORD_PATTERN } from '../../shared/error-message';

const passwordsMatch = (group: AbstractControl): ValidationErrors | null => {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password && confirm && password !== confirm ? { mismatch: true } : null;
};

/** Pantalla del enlace del correo: activar la cuenta (invitación) o restablecer la contraseña. */
@Component({
  selector: 'app-set-password',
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
    AuthCardComponent,
  ],
  template: `
    <app-auth-card>
      @switch (state()) {
        @case ('loading') {
          <div class="flex justify-center py-8"><mat-progress-spinner mode="indeterminate" diameter="40" /></div>
        }

        @case ('invalid') {
          <mat-icon class="mb-2 !size-12 !text-5xl text-brand-navy">link_off</mat-icon>
          <h1 class="m-0 mb-2 text-2xl font-bold text-on-surface">Enlace no válido</h1>
          <p class="mb-5 leading-relaxed text-on-surface-variant">
            El enlace ya se usó o venció. Pide al administrador que te envíe uno nuevo, o solicita otro desde
            "¿Olvidaste tu contraseña?".
          </p>
          <div class="flex flex-col gap-2">
            <a mat-flat-button routerLink="/forgot-password" class="!h-12 !font-bold">Solicitar un enlace nuevo</a>
            <a mat-button routerLink="/login">Volver a iniciar sesión</a>
          </div>
        }

        @case ('ready') {
          @if (info(); as data) {
            <h1 class="m-0 mb-2 text-2xl font-bold text-on-surface">
              {{ data.pendingSetup ? 'Activa tu cuenta' : 'Restablece tu contraseña' }}
            </h1>
            <p class="mb-5 leading-relaxed text-on-surface-variant">
              Hola, <strong>{{ data.name }}</strong>.
              {{ data.pendingSetup ? 'Define tu contraseña para empezar a usar el sistema.' : 'Escribe tu nueva contraseña.' }}
              Entrarás con <strong>{{ data.email }}</strong>.
            </p>
          }

          <form [formGroup]="form" class="flex flex-col gap-2" (ngSubmit)="submit()" novalidate>
            <mat-form-field appearance="outline">
              <mat-label>Nueva contraseña</mat-label>
              <input
                matInput
                formControlName="password"
                autocomplete="new-password"
                [type]="hidePassword() ? 'password' : 'text'"
              />
              <button
                mat-icon-button
                matSuffix
                type="button"
                (click)="hidePassword.set(!hidePassword())"
                [attr.aria-label]="hidePassword() ? 'Mostrar contraseña' : 'Ocultar contraseña'"
              >
                <mat-icon>{{ hidePassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
              </button>
              <mat-hint>{{ hint }}</mat-hint>
              @if (form.controls.password.invalid) {
                <mat-error>{{ hint }}</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Confirmar contraseña</mat-label>
              <input
                matInput
                formControlName="confirmPassword"
                autocomplete="new-password"
                [type]="hidePassword() ? 'password' : 'text'"
              />
              @if (form.controls.confirmPassword.hasError('required')) {
                <mat-error>Es obligatoria</mat-error>
              }
            </mat-form-field>

            @if (form.hasError('mismatch') && form.controls.confirmPassword.touched) {
              <app-alert>Las contraseñas no coinciden</app-alert>
            }
            @if (errorText(); as message) {
              <app-alert>{{ message }}</app-alert>
            }

            <button mat-flat-button type="submit" class="mt-1 !h-12 !font-bold" [disabled]="form.invalid || saving()">
              @if (saving()) {
                <mat-progress-spinner mode="indeterminate" diameter="22" />
              } @else {
                Guardar contraseña
              }
            </button>
          </form>
        }
      }
    </app-auth-card>
  `,
})
export class SetPasswordComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);

  private readonly token = this.route.snapshot.paramMap.get('token') ?? '';

  protected readonly hint = PASSWORD_HINT;
  protected readonly state = signal<'loading' | 'invalid' | 'ready'>('loading');
  protected readonly info = signal<AccessLinkInfo | null>(null);
  protected readonly saving = signal(false);
  protected readonly hidePassword = signal(true);
  protected readonly errorText = signal<string | null>(null);

  protected readonly form = new FormGroup(
    {
      password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(PASSWORD_PATTERN)] }),
      confirmPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    },
    { validators: passwordsMatch },
  );

  async ngOnInit(): Promise<void> {
    const info = await this.auth.checkAccessLink(this.token);
    this.info.set(info);
    this.state.set(info ? 'ready' : 'invalid');
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.saving()) return;

    this.saving.set(true);
    this.errorText.set(null);
    const error = await this.auth.setPassword(this.token, this.form.controls.password.value);
    this.saving.set(false);

    if (error) {
      this.errorText.set(error);
      return;
    }
    // Si había una sesión abierta en este navegador, la API ya la cerró al cambiar la contraseña.
    this.auth.currentUser.set(null);
    this.snackBar.open('Contraseña guardada. Ya puedes iniciar sesión.', 'Cerrar', { duration: 5000 });
    await this.router.navigate(['/login']);
  }
}
