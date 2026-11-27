import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { BreakpointObserver } from '@angular/cdk/layout';
import { MatSnackBar } from '@angular/material/snack-bar';
import { filter, map } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../services/auth.service';
import { RealtimeService } from '../services/realtime.service';
import { Role } from '../models/user.model';

interface NavItem {
  label: string;
  icon: string;
  route: string;
  roles: Role[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const ALL = [Role.Admin, Role.Coordinator, Role.Assistant];
const MANAGEMENT = [Role.Admin, Role.Coordinator];
const ADMIN = [Role.Admin];

/** Menú de la aplicación. Cada pantalla se muestra solo a los roles que la pueden usar. */
const NAV: NavGroup[] = [
  {
    title: 'Operación',
    items: [
      { label: 'Inicio', icon: 'dashboard', route: '/home', roles: ALL },
      { label: 'Viajes', icon: 'local_shipping', route: '/travels', roles: ALL },
      { label: 'Facturas', icon: 'receipt_long', route: '/bills', roles: MANAGEMENT },
      { label: 'Nómina de operadores', icon: 'badge', route: '/payroll/driver', roles: ADMIN },
      { label: 'Nómina de propietarios', icon: 'handshake', route: '/payroll/owner', roles: ADMIN },
    ],
  },
  {
    title: 'Catálogos',
    items: [
      { label: 'Clientes', icon: 'groups', route: '/catalogs/clients', roles: ALL },
      { label: 'Destinos', icon: 'place', route: '/catalogs/destinations', roles: ALL },
      { label: 'Propietarios', icon: 'business_center', route: '/catalogs/owners', roles: ALL },
      { label: 'Operadores', icon: 'airline_seat_recline_normal', route: '/catalogs/operators', roles: ALL },
      { label: 'Unidades', icon: 'directions_bus', route: '/catalogs/units', roles: ALL },
      { label: 'Tarifas', icon: 'sell', route: '/catalogs/rates', roles: ALL },
    ],
  },
  {
    title: 'Reportes',
    items: [
      { label: 'Viajes', icon: 'route', route: '/reports/travels', roles: ALL },
      { label: 'Facturas', icon: 'request_quote', route: '/reports/bills', roles: MANAGEMENT },
      { label: 'Saldo de clientes', icon: 'account_balance_wallet', route: '/reports/clients', roles: MANAGEMENT },
      { label: 'Pagos a operadores', icon: 'payments', route: '/reports/payments/driver', roles: ADMIN },
      { label: 'Pagos a propietarios', icon: 'paid', route: '/reports/payments/owner', roles: ADMIN },
    ],
  },
  {
    title: 'Administración',
    items: [
      { label: 'Usuarios', icon: 'group', route: '/users', roles: ADMIN },
      { label: 'Accesos', icon: 'history', route: '/login-log', roles: ADMIN },
      { label: 'Parámetros', icon: 'tune', route: '/settings', roles: ADMIN },
    ],
  },
];

/**
 * Marco de la aplicación: menú lateral agrupado por área y barra superior con el usuario.
 * En pantalla ancha el menú está fijo; en tablet y celular se abre con el botón de menú.
 */
@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
  ],
  template: `
    <mat-sidenav-container class="!h-screen bg-surface">
      <mat-sidenav
        #sidenav
        class="!w-64 !border-r !border-outline-variant print:!hidden"
        [mode]="wide() ? 'side' : 'over'"
        [opened]="wide()"
        [fixedInViewport]="true"
      >
        <div class="flex h-full flex-col">
          <a routerLink="/home" class="block shrink-0 border-b-4 border-brand-orange px-4 py-3" (click)="closeIfOver()">
            <img src="logo.png" alt="Dhagama Transportes" class="mx-auto block h-auto w-40" width="160" height="136" />
          </a>
          <nav class="min-h-0 flex-1 overflow-y-auto px-3 py-3" aria-label="Menú principal">
            @for (group of groups(); track group.title) {
              <p class="mt-3 mb-1 px-3 text-[11px] font-bold tracking-widest text-on-surface-variant uppercase first:mt-0">
                {{ group.title }}
              </p>
              @for (item of group.items; track item.route) {
                <a
                  [routerLink]="item.route"
                  routerLinkActive="!bg-brand-orange-soft !text-brand-orange-dark !border-brand-orange font-bold"
                  class="mb-0.5 flex items-center gap-3 rounded-lg border-l-4 border-transparent px-3 py-2 text-sm font-medium text-on-surface no-underline transition-colors hover:bg-surface-container"
                  (click)="closeIfOver()"
                >
                  <mat-icon class="!size-5 shrink-0 !text-xl">{{ item.icon }}</mat-icon>
                  <span class="truncate">{{ item.label }}</span>
                </a>
              }
            }
          </nav>
          <p class="m-0 shrink-0 border-t border-outline-variant px-4 py-2 text-xs text-on-surface-variant/70">v{{ version }}</p>
        </div>
      </mat-sidenav>

      <mat-sidenav-content class="!flex !flex-col">
        <mat-toolbar class="sticky top-0 z-10 shrink-0 gap-2 border-b border-outline-variant !px-3 sm:!px-4 print:!hidden">
          @if (!wide()) {
            <button mat-icon-button type="button" (click)="sidenav.toggle()" aria-label="Abrir menú">
              <mat-icon>menu</mat-icon>
            </button>
          }
          <span class="truncate text-base font-bold text-on-surface sm:text-lg">{{ section() }}</span>
          <span class="flex-1"></span>
          @if (realtime.lost()) {
            <mat-icon
              class="mr-1 text-on-surface-variant"
              matTooltip="Sin actualización en vivo. Los cambios de otros usuarios aparecen al recargar."
              aria-label="Sin actualización en vivo"
              >cloud_off</mat-icon
            >
          }
          @if (auth.currentUser(); as user) {
            <button mat-button type="button" [matMenuTriggerFor]="userMenu" [attr.aria-label]="'Menú de ' + user.name">
              <mat-icon>account_circle</mat-icon>
              <span class="max-sm:hidden">{{ user.name }}</span>
              <mat-icon iconPositionEnd>arrow_drop_down</mat-icon>
            </button>
            <mat-menu #userMenu="matMenu" xPosition="before">
              <div class="flex flex-col px-4 pt-2 pb-3">
                <strong>{{ user.name }}</strong>
                <span class="text-sm text-on-surface-variant">{{ user.email }}</span>
                <span class="text-sm font-semibold text-brand-orange-dark">{{ user.role }}</span>
              </div>
              <a mat-menu-item routerLink="/change-password">
                <mat-icon>lock_reset</mat-icon>
                <span>Cambiar contraseña</span>
              </a>
              <button mat-menu-item type="button" (click)="auth.logOut()">
                <mat-icon>logout</mat-icon>
                <span>Cerrar sesión</span>
              </button>
            </mat-menu>
          }
        </mat-toolbar>
        <main class="mx-auto w-full max-w-[1600px] flex-1 px-[clamp(1rem,3vw,2.5rem)] py-6 print:p-0">
          <router-outlet />
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
})
export class ShellComponent implements OnInit, OnDestroy {
  protected readonly auth = inject(AuthService);
  protected readonly realtime = inject(RealtimeService);
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sidenav = viewChild.required<MatSidenav>('sidenav');

  protected readonly version = '1.0.0';
  protected readonly wide = toSignal(
    inject(BreakpointObserver)
      .observe('(min-width: 1024px)')
      .pipe(map((state) => state.matches)),
    { initialValue: true },
  );

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );

  /** Grupos con solo las pantallas del rol del usuario. */
  protected readonly groups = computed(() => {
    const user = this.auth.currentUser();
    if (!user) return [];
    return NAV.map((group) => ({ ...group, items: group.items.filter((item) => item.roles.includes(user.idRole)) })).filter(
      (group) => group.items.length > 0,
    );
  });

  /** Nombre de la pantalla actual, para la barra superior. */
  protected readonly section = computed(() => {
    const url = this.url().split('?')[0];
    const items = NAV.flatMap((group) => group.items.map((item) => ({ ...item, group: group.title })));
    const match = items.filter((item) => url === item.route || url.startsWith(item.route + '/')).sort((a, b) => b.route.length - a.route.length)[0];
    if (url.startsWith('/change-password')) return 'Cambiar contraseña';
    if (!match) return 'Dhagama Transportes';
    return match.group === 'Operación' || match.group === 'Administración' ? match.label : `${match.group}: ${match.label}`;
  });

  ngOnInit(): void {
    void this.realtime.connect();
    this.realtime.sessionCheck$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => void this.recheckSession());
  }

  protected closeIfOver(): void {
    if (!this.wide()) void this.sidenav().close();
  }

  /**
   * Un administrador desactivó a este usuario, cambió su rol o se cambió su contraseña en otro lado.
   * Sin sesión: al login. Con otro rol: se actualiza el menú y se va a Inicio.
   */
  private async recheckSession(): Promise<void> {
    const roleBefore = this.auth.currentUser()?.idRole;
    const result = await this.auth.checkSession();
    if (result === 'invalid') {
      this.snackBar.open('Tu sesión se cerró: tu usuario cambió o se desactivó. Vuelve a iniciar sesión.', 'Cerrar', { duration: 8000 });
      await this.router.navigate(['/login']);
      return;
    }
    const roleAfter = this.auth.currentUser()?.idRole;
    if (result === 'valid' && roleBefore !== undefined && roleAfter !== roleBefore) {
      this.snackBar.open(`Tu rol cambió a ${this.auth.currentUser()?.role}.`, 'Cerrar', { duration: 6000 });
      await this.router.navigate(['/home']);
    }
  }

  /** Al cerrar sesión se sale del marco: se corta el tiempo real. */
  ngOnDestroy(): void {
    this.realtime.disconnect();
  }
}
