import { Routes } from '@angular/router';
import { authGuard, noAuthGuard } from './guards/auth.guard';
import { roleGuard } from './guards/role.guard';
import { Role } from './models/user.model';

/** Administrador y Coordinador. El Auxiliar no entra a estas pantallas (la API también lo impide). */
const MANAGEMENT = [Role.Admin, Role.Coordinator];
const ADMIN = [Role.Admin];

const travelList = () => import('./screens/travels/travel-list').then((m) => m.TravelListComponent);
const billList = () => import('./screens/bills/bill-list').then((m) => m.BillListComponent);

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [noAuthGuard],
    loadComponent: () => import('./screens/login/login').then((m) => m.LoginComponent),
  },
  {
    path: 'forgot-password',
    canActivate: [noAuthGuard],
    loadComponent: () => import('./screens/forgot-password/forgot-password').then((m) => m.ForgotPasswordComponent),
  },
  {
    // Enlace del correo (invitación o restablecimiento). Pública: no requiere sesión.
    path: 'set-password/:token',
    loadComponent: () => import('./screens/set-password/set-password').then((m) => m.SetPasswordComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell').then((m) => m.ShellComponent),
    children: [
      { path: 'home', loadComponent: () => import('./screens/home/home').then((m) => m.HomeComponent) },
      {
        path: 'change-password',
        loadComponent: () => import('./screens/change-password/change-password').then((m) => m.ChangePasswordComponent),
      },

      // ---- Operación
      // Viajes: todos los roles capturan; foliar y eliminar los valida la API (Administrador y Coordinador).
      { path: 'travels', loadComponent: travelList },
      { path: 'bills', canActivate: [roleGuard(MANAGEMENT)], loadComponent: billList },
      {
        path: 'bills/:id',
        canActivate: [roleGuard(MANAGEMENT)],
        loadComponent: () => import('./screens/bills/bill-detail').then((m) => m.BillDetailComponent),
      },
      {
        path: 'payroll/:type',
        canActivate: [roleGuard(ADMIN)],
        loadComponent: () => import('./screens/payroll/payroll-list').then((m) => m.PayrollListComponent),
      },

      // ---- Catálogos: todos los roles consultan; Administrador y Coordinador modifican (lo valida la API).
      {
        path: 'catalogs/:name',
        loadComponent: () => import('./screens/catalogs/catalog-list').then((m) => m.CatalogListComponent),
      },

      // ---- Reportes
      { path: 'reports/travels', data: { report: true }, loadComponent: travelList },
      { path: 'reports/bills', data: { report: true }, canActivate: [roleGuard(MANAGEMENT)], loadComponent: billList },
      {
        path: 'reports/clients',
        canActivate: [roleGuard(MANAGEMENT)],
        loadComponent: () => import('./screens/reports/clients-balance').then((m) => m.ClientsBalanceComponent),
      },
      {
        path: 'reports/payments/:type',
        canActivate: [roleGuard(ADMIN)],
        loadComponent: () => import('./screens/reports/payments-report').then((m) => m.PaymentsReportComponent),
      },

      // ---- Administración
      {
        path: 'users',
        canActivate: [roleGuard(ADMIN)],
        loadComponent: () => import('./screens/users/users').then((m) => m.UsersComponent),
      },
      {
        path: 'login-log',
        canActivate: [roleGuard(ADMIN)],
        loadComponent: () => import('./screens/login-log/login-log').then((m) => m.LoginLogComponent),
      },
      {
        path: 'settings',
        canActivate: [roleGuard(ADMIN)],
        loadComponent: () => import('./screens/settings/settings').then((m) => m.SettingsComponent),
      },

      { path: '', redirectTo: 'home', pathMatch: 'full' },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
