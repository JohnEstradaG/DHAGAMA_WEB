import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../services/auth.service';
import { AlertComponent } from '../../shared/alert';
import { AuthCardComponent } from '../../shared/auth-card';

@Component({
  selector: 'app-forgot-password',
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
      @if (!sent()) {
        <h1 class="m-0 mb-2 text-2xl font-bold text-on-surface">¿Olvidaste tu contraseña?</h1>
        <p class="mb-5 leading-relaxed text-on-surface-variant">
          Escribe tu correo y te enviaremos un enlace para restablecerla.
        </p>

        <form class="flex flex-col gap-2" (ngSubmit)="submit()" novalidate>
          <mat-form-field appearance="outline">
            <mat-label>Correo electrónico</mat-label>
            <input matInput type="email" [formControl]="email" autocomplete="email" required />
            <mat-icon matSuffix>mail</mat-icon>
            @if (email.hasError('required')) {
              <mat-error>El correo es <strong>obligatorio</strong></mat-error>
            } @else if (email.hasError('email')) {
              <mat-error>El correo no es <strong>válido</strong></mat-error>
            }
          </mat-form-field>

          @if (errorText(); as message) {
            <app-alert>{{ message }}</app-alert>
          }

          <button mat-flat-button type="submit" class="mt-1 !h-12 !font-bold" [disabled]="email.invalid || loading()">
            @if (loading()) {
              <mat-progress-spinner mode="indeterminate" diameter="22" />
            } @else {
              Enviar enlace
            }
          </button>
        </form>
      } @else {
        <mat-icon class="mb-2 !size-12 !text-5xl text-brand-navy">mark_email_read</mat-icon>
        <h1 class="m-0 mb-2 text-2xl font-bold text-on-surface">Revisa tu correo</h1>
        <p class="mb-5 leading-relaxed text-on-surface-variant">
          Si <strong>{{ email.value }}</strong> está registrado, te enviamos un enlace para restablecer tu contraseña.
          El enlace vence en 1 hora.
        </p>
      }

      <a mat-button routerLink="/login" class="mt-5">
        <mat-icon>arrow_back</mat-icon>
        Volver a iniciar sesión
      </a>
    </app-auth-card>
  `,
})
export class ForgotPasswordComponent {
  private readonly auth = inject(AuthService);

  protected readonly loading = signal(false);
  protected readonly sent = signal(false);
  protected readonly errorText = signal<string | null>(null);
  protected readonly email = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] });

  protected async submit(): Promise<void> {
    if (this.email.invalid || this.loading()) return;

    this.loading.set(true);
    this.errorText.set(null);
    const error = await this.auth.forgotPassword(this.email.value.trim());
    this.loading.set(false);

    if (error) {
      this.errorText.set(error);
    } else {
      this.sent.set(true);
    }
  }
}
