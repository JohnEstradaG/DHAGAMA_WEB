import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Solo deja pasar a usuarios con sesión activa.
 * Si la API no responde, no se da por cerrada la sesión: el login muestra el aviso de conexión.
 */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.currentUser()) return true;

  const session = await auth.checkSession();
  if (session === 'valid') return true;
  return router.createUrlTree(['/login'], {
    queryParams: { ...(session === 'offline' ? { offline: 1 } : {}), returnUrl: state.url },
  });
};

/** Solo deja pasar a usuarios sin sesión (login). Si ya hay sesión, va al inicio. */
export const noAuthGuard: CanActivateFn = async (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.currentUser() || (await auth.checkSession()) === 'valid') {
    return router.parseUrl(safeReturnUrl(route.queryParamMap.get('returnUrl')));
  }
  return true;
};

/** Solo rutas internas de la app, para no redirigir a otro sitio. */
export const safeReturnUrl = (url: string | null): string =>
  url && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/login') ? url : '/home';
