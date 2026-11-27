import { HttpErrorResponse } from '@angular/common/http';

/** Extrae un mensaje legible de un error devuelto por la API. */
export const errorMessage = (error: unknown, fallback = 'Ocurrió un error inesperado'): string => {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No hay conexión con el servidor';
    const body = error.error;
    if (typeof body?.response === 'string') return body.response;
    if (typeof body?.message === 'string' && body.message !== 'error') return body.message;
  }
  return fallback;
};

/** Contraseña: 8 a 72 caracteres con letras y números (igual que la API). */
export const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
export const PASSWORD_HINT = 'Mínimo 8 caracteres, con letras y números';
