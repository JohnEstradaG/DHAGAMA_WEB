import { ApplicationConfig, DEFAULT_CURRENCY_CODE, isDevMode, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideServiceWorker } from '@angular/service-worker';
import { registerLocaleData } from '@angular/common';
import localeEsMx from '@angular/common/locales/es-MX';
import { routes } from './app.routes';
import { errorHandlerInterceptor } from './app-error-handler.interceptor';

// Formatos de México: $1,234.56 y fechas dd/MM/yyyy.
registerLocaleData(localeEsMx);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([errorHandlerInterceptor])),
    { provide: LOCALE_ID, useValue: 'es-MX' },
    // El pipe `currency` usa pesos mexicanos sin tener que indicarlo cada vez.
    { provide: DEFAULT_CURRENCY_CODE, useValue: 'MXN' },
    // PWA: el service worker guarda la app para que abra rápido y se pueda instalar.
    // Se registra cuando la app ya cargó (o a los 30 s) para no competir con la primera carga.
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
