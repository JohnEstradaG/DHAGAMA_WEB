import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../services/auth.service';
import { BillsService, EMPTY_BILL_FILTERS } from '../../services/bills.service';
import { PayrollService } from '../../services/payroll.service';
import { RealtimeService } from '../../services/realtime.service';
import { EMPTY_TRAVEL_FILTERS, TravelsService } from '../../services/travels.service';
import { Role } from '../../models/user.model';
import { money } from '../../shared/format';
import { PageHeaderComponent } from '../../shared/page-header';
import { StatCardComponent } from '../../shared/stat-card';
import { Tone } from '../../shared/tone';

interface Card {
  label: string;
  value: string;
  icon: string;
  tone: Tone;
  detail?: string;
  link: string;
}

interface Shortcut {
  label: string;
  icon: string;
  route: string;
}

/**
 * Inicio: lo que necesita atención hoy, según el rol.
 * Cada tarjeta se pide por separado: si una falla (por ejemplo, sin permiso), las demás se muestran igual.
 */
@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatIconModule, PageHeaderComponent, StatCardComponent],
  template: `
    <app-page-header [title]="'Hola, ' + firstName()" subtitle="Esto es lo que hay pendiente en la operación." />

    <div class="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      @for (card of cards(); track card.label) {
        <app-stat-card [label]="card.label" [value]="card.value" [icon]="card.icon" [tone]="card.tone" [detail]="card.detail ?? null" [link]="card.link" />
      }
    </div>

    <h2 class="mt-0 mb-3 text-lg font-bold">Accesos rápidos</h2>
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      @for (shortcut of shortcuts(); track shortcut.route) {
        <a
          [routerLink]="shortcut.route"
          class="flex flex-col items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-5 text-center text-sm font-semibold text-on-surface no-underline transition-colors hover:border-brand-orange hover:bg-brand-orange-soft"
        >
          <mat-icon class="!size-8 !text-3xl text-brand-orange">{{ shortcut.icon }}</mat-icon>
          {{ shortcut.label }}
        </a>
      }
    </div>
  `,
})
export class HomeComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly travels = inject(TravelsService);
  private readonly bills = inject(BillsService);
  private readonly payroll = inject(PayrollService);

  /** Tiempo real: se actualizan los números cuando cambian viajes, facturas o nómina. */
  private readonly live = inject(RealtimeService).watch(['travels', 'bills', 'payroll'], () => void this.load());

  protected readonly firstName = computed(() => this.auth.currentUser()?.name.split(' ')[0] ?? '');
  protected readonly cards = signal<Card[]>([]);

  protected readonly shortcuts = computed<Shortcut[]>(() => {
    const all: (Shortcut & { roles: Role[] })[] = [
      { label: 'Nuevo viaje', icon: 'local_shipping', route: '/travels', roles: [Role.Admin, Role.Coordinator, Role.Assistant] },
      { label: 'Facturas', icon: 'receipt_long', route: '/bills', roles: [Role.Admin, Role.Coordinator] },
      { label: 'Nómina de operadores', icon: 'badge', route: '/payroll/driver', roles: [Role.Admin] },
      { label: 'Nómina de propietarios', icon: 'handshake', route: '/payroll/owner', roles: [Role.Admin] },
      { label: 'Reporte de viajes', icon: 'route', route: '/reports/travels', roles: [Role.Admin, Role.Coordinator, Role.Assistant] },
      { label: 'Saldo de clientes', icon: 'account_balance_wallet', route: '/reports/clients', roles: [Role.Admin, Role.Coordinator] },
    ];
    const user = this.auth.currentUser();
    return user ? all.filter((s) => s.roles.includes(user.idRole)) : [];
  });

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    const loaders: Promise<Card | null>[] = [this.travelsCard(1), this.travelsCard(2)];
    if (this.auth.hasRole(Role.Admin, Role.Coordinator)) loaders.push(this.balanceCard(), this.billsDueCard());
    if (this.auth.hasRole(Role.Admin)) loaders.push(this.payrollCard('driver'), this.payrollCard('owner'));
    const cards = (await Promise.all(loaders.map((p) => p.catch(() => null)))).filter((c): c is Card => c !== null);
    this.cards.set(cards);
  }

  private async travelsCard(idTravelStatus: 1 | 2): Promise<Card> {
    const result = await this.travels.getPage(0, 1, { ...EMPTY_TRAVEL_FILTERS, idTravelStatus });
    return idTravelStatus === 1
      ? { label: 'Viajes por foliar', value: String(result.total), icon: 'confirmation_number', tone: 'orange', detail: 'Capturados, sin folio', link: '/travels' }
      : { label: 'Viajes por facturar', value: String(result.total), icon: 'pending_actions', tone: 'blue', detail: 'Foliados, sin factura', link: '/travels' };
  }

  private async billsDueCard(): Promise<Card> {
    const result = await this.bills.getPage(0, 1, { ...EMPTY_BILL_FILTERS, idStatus: 3 });
    return { label: 'Facturas vencidas', value: String(result.total), icon: 'warning', tone: result.total > 0 ? 'red' : 'green', detail: money(result.sums.balance) + ' por cobrar', link: '/bills' };
  }

  private async balanceCard(): Promise<Card> {
    const rows = await this.bills.getClientsBalance();
    const total = rows.reduce((sum, r) => sum + r.balance, 0);
    return { label: 'Por cobrar a clientes', value: money(total), icon: 'account_balance_wallet', tone: 'amber', detail: rows.length + ' clientes con saldo', link: '/reports/clients' };
  }

  private async payrollCard(type: 'driver' | 'owner'): Promise<Card> {
    const rows = await this.payroll.getPending(type);
    const total = rows.reduce((sum, r) => sum + r.amount, 0);
    return {
      label: type === 'driver' ? 'Nómina de operadores' : 'Nómina de propietarios',
      value: money(total),
      icon: type === 'driver' ? 'badge' : 'handshake',
      tone: 'green',
      detail: rows.length + (type === 'driver' ? ' operadores por pagar' : ' propietarios por pagar'),
      link: `/payroll/${type}`,
    };
  }
}
