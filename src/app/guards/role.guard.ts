import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/** Restringe una ruta a los roles indicados. Se usa después de authGuard. */
export const roleGuard = (allowedRoles: number[]): CanActivateFn => {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    return auth.hasRole(...allowedRoles) ? true : router.parseUrl('/home');
  };
};
