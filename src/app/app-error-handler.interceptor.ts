import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injector } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './services/auth.service';

export const errorHandlerInterceptor: HttpInterceptorFn = (req, next) => {
  // Se resuelve al fallar la petición para evitar una dependencia circular con AuthService.
  const injector = inject(Injector);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const isAuthRequest = req.url.includes('/auth/');

      if (error.status === 401 && !isAuthRequest) {
        // La sesión caducó o fue cerrada desde otro lugar.
        void injector.get(AuthService).logOut();
      }
      return throwError(() => error);
    }),
  );
};
