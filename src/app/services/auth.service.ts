import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { RequestService } from './request.service';
import { AccessLinkInfo, userAdapter, UserDto, UserModel } from '../models/user.model';
import { errorMessage } from '../shared/error-message';

export type SessionCheck = 'valid' | 'invalid' | 'offline';

/** Reintentos al verificar la sesión: cubren los ~2 s que tarda la API en reiniciarse. */
const SESSION_CHECK_ATTEMPTS = 4;
const SESSION_CHECK_DELAY_MS = 1000;

export interface SignInResult {
  success: boolean;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly requestService = inject(RequestService);
  private readonly router = inject(Router);
  private readonly basePath = '/auth';
  private logoutPromise: Promise<void> | null = null;

  readonly currentUser = signal<UserModel | null>(null);
  readonly isAuthenticated = computed(() => !!this.currentUser());

  hasRole(...roleIds: number[]): boolean {
    const user = this.currentUser();
    return !!user && roleIds.includes(user.idRole);
  }

  /**
   * Consulta a la API si la sesión sigue siendo válida.
   * - 'valid': hay sesión. - 'invalid': la API respondió que no (401).
   * - 'offline': la API no respondió. Se reintenta unos segundos antes, porque en desarrollo
   *   la API se reinicia sola al recompilar; un corte así no debe cerrar la sesión.
   */
  async checkSession(): Promise<SessionCheck> {
    for (let attempt = 0; attempt < SESSION_CHECK_ATTEMPTS; attempt++) {
      try {
        const res = await this.requestService.requestGet<UserDto>(`${this.basePath}/me`);
        if (res?.response) {
          this.currentUser.set(userAdapter(res.response));
          return 'valid';
        }
        break;
      } catch (error) {
        const status = (error as HttpErrorResponse).status;
        // 401/403: la sesión no es válida. Cualquier otra cosa (sin respuesta, 5xx): reintentar.
        if (status === 401 || status === 403) break;
        if (attempt < SESSION_CHECK_ATTEMPTS - 1) {
          await new Promise((resolve) => setTimeout(resolve, SESSION_CHECK_DELAY_MS));
          continue;
        }
        this.currentUser.set(null);
        return 'offline';
      }
    }
    this.currentUser.set(null);
    return 'invalid';
  }

  async signIn(email: string, password: string): Promise<SignInResult> {
    try {
      const res = await this.requestService.requestPost<UserDto>(`${this.basePath}/log-in`, { email, password });
      if (res?.response) {
        this.currentUser.set(userAdapter(res.response));
        return { success: true };
      }
      return { success: false, message: 'No se pudo iniciar sesión' };
    } catch (error) {
      const status = (error as HttpErrorResponse).status;
      if (status === 403) return { success: false, message: 'Correo o contraseña incorrectos' };
      return { success: false, message: errorMessage(error, 'No se pudo iniciar sesión') };
    }
  }

  /** Cambio voluntario desde el perfil. Devuelve null si fue correcto, o el mensaje de error. */
  async changePassword(currentPassword: string, newPassword: string): Promise<string | null> {
    try {
      await this.requestService.requestPost<string>(`${this.basePath}/change-password`, { currentPassword, newPassword });
      return null;
    } catch (error) {
      return errorMessage(error, 'No se pudo cambiar la contraseña');
    }
  }

  /** "Olvidé mi contraseña". Devuelve null si la solicitud se aceptó, o el mensaje de error. */
  async forgotPassword(email: string): Promise<string | null> {
    try {
      await this.requestService.requestPost<string>(`${this.basePath}/forgot-password`, { email });
      return null;
    } catch (error) {
      return errorMessage(error, 'No se pudo enviar la solicitud');
    }
  }

  /** Verifica el enlace del correo. Devuelve null si no es válido o ya venció. */
  async checkAccessLink(token: string): Promise<AccessLinkInfo | null> {
    try {
      const res = await this.requestService.requestPost<AccessLinkInfo>(`${this.basePath}/access-link`, { token });
      return res.response;
    } catch {
      return null;
    }
  }

  /** Define la contraseña con el enlace del correo. Devuelve null si fue correcto, o el mensaje de error. */
  async setPassword(token: string, password: string): Promise<string | null> {
    try {
      await this.requestService.requestPost<string>(`${this.basePath}/set-password`, { token, password });
      return null;
    } catch (error) {
      return errorMessage(error, 'No se pudo guardar la contraseña');
    }
  }

  logOut(): Promise<void> {
    if (this.logoutPromise) return this.logoutPromise;
    this.logoutPromise = this.performLogout().finally(() => {
      this.logoutPromise = null;
    });
    return this.logoutPromise;
  }

  private async performLogout(): Promise<void> {
    try {
      await this.requestService.requestPost<void>(`${this.basePath}/log-out`, {});
    } catch {
      // Aunque falle el servidor, la sesión local se cierra.
    } finally {
      sessionStorage.clear();
      this.currentUser.set(null);
      await this.router.navigate(['/login']);
    }
  }
}
