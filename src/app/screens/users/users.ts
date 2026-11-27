import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AccessLinkResult, RoleModel, STATUS_ACTIVE, STATUS_INACTIVE, UserModel } from '../../models/user.model';
import { AuthService } from '../../services/auth.service';
import { UsersService } from '../../services/users.service';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog';
import { errorMessage } from '../../shared/error-message';
import { BadgeComponent } from '../../shared/badge';
import { PageHeaderComponent } from '../../shared/page-header';
import { AccessLinkDialogComponent } from './access-link-dialog';
import { UserFormDialogComponent, UserFormDialogResult } from './user-form-dialog';
import { SPANISH_PAGINATOR } from '../../shared/paginator-intl';
import { RealtimeService } from '../../services/realtime.service';

@Component({
  selector: 'app-users',
  templateUrl: './users.html',
  providers: [SPANISH_PAGINATOR],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    DatePipe,
    NgTemplateOutlet,
    MatMenuModule,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTooltipModule,
    BadgeComponent,
    PageHeaderComponent,
  ],
})
export class UsersComponent implements OnInit {
  private readonly usersService = inject(UsersService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  /** Tiempo real: si otro usuario cambia algo, se recarga. */
  private readonly live = inject(RealtimeService).watch(['users'], () => void this.load());
  private readonly destroyRef = inject(DestroyRef);

  protected readonly columns = ['name', 'email', 'role', 'status', 'lastLogin', 'actions'];
  protected readonly STATUS_ACTIVE = STATUS_ACTIVE;

  protected readonly users = signal<UserModel[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly page = signal(0);
  protected readonly size = signal(10);
  private roles: RoleModel[] = [];

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly statusControl = new FormControl(0, { nonNullable: true });

  ngOnInit(): void {
    this.searchControl.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reloadFromStart());
    this.statusControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.reloadFromStart());

    void this.load();
    void this.usersService.getRoles().then((roles) => (this.roles = roles)).catch(() => undefined);
  }

  protected isSelf(user: UserModel): boolean {
    return user.id === this.auth.currentUser()?.id;
  }

  /** La invitación se envió pero el enlace ya venció sin que el usuario lo usara. */
  protected invitationExpired(user: UserModel): boolean {
    return user.pendingSetup && (!user.setupTokenExpires || user.setupTokenExpires.getTime() < Date.now());
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
    void this.load();
  }

  private reloadFromStart(): void {
    this.page.set(0);
    void this.load();
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await this.usersService.getAll({
        page: this.page(),
        size: this.size(),
        search: this.searchControl.value.trim(),
        status: this.statusControl.value,
      });
      this.users.set(result.items);
      this.total.set(result.total);
    } catch (error) {
      this.notify(errorMessage(error, 'No se pudo cargar la lista de usuarios'));
    } finally {
      this.loading.set(false);
    }
  }

  protected openForm(user: UserModel | null): void {
    this.dialog
      .open(UserFormDialogComponent, {
        width: '520px',
        data: { user, roles: this.roles, isSelf: !!user && this.isSelf(user) },
      })
      .afterClosed()
      .subscribe((result?: UserFormDialogResult) => {
        if (!result) return;
        if ('created' in result) {
          const { user: created, accessLink } = result.created;
          this.reportAccessLink(accessLink, created, 'invite', 'Usuario creado');
        } else {
          this.notify('Usuario actualizado');
        }
        void this.load();
      });
  }

  /** Reenvía la invitación (sin contraseña) o envía un enlace para restablecer la contraseña. */
  protected sendAccessLink(user: UserModel): void {
    const invite = user.pendingSetup;
    this.dialog
      .open(ConfirmDialogComponent, {
        width: '460px',
        data: {
          title: invite ? 'Reenviar invitación' : 'Restablecer contraseña',
          message: invite
            ? `Se enviará a ${user.email} un enlace nuevo para que ${user.name} active su cuenta. El enlace anterior dejará de funcionar.`
            : `Se enviará a ${user.email} un enlace para que ${user.name} defina una nueva contraseña. Su contraseña actual seguirá funcionando hasta que la cambie.`,
          confirmLabel: 'Enviar enlace',
        },
      })
      .afterClosed()
      .subscribe(async (confirmed?: boolean) => {
        if (!confirmed) return;
        try {
          const result = await this.usersService.sendAccessLink(user.id);
          this.reportAccessLink(result.accessLink, user, result.kind, null);
          void this.load();
        } catch (error) {
          this.notify(errorMessage(error, 'No se pudo enviar el enlace'));
        }
      });
  }

  protected toggleStatus(user: UserModel): void {
    const activate = user.idStatus !== STATUS_ACTIVE;
    this.dialog
      .open(ConfirmDialogComponent, {
        width: '460px',
        data: {
          title: activate ? 'Activar usuario' : 'Desactivar usuario',
          message: activate
            ? `¿Activar a ${user.name}? Podrá iniciar sesión de nuevo.`
            : `¿Desactivar a ${user.name}? Se cerrarán sus sesiones y no podrá iniciar sesión.`,
          confirmLabel: activate ? 'Activar' : 'Desactivar',
        },
      })
      .afterClosed()
      .subscribe(async (confirmed?: boolean) => {
        if (!confirmed) return;
        try {
          await this.usersService.setStatus(user.id, activate ? STATUS_ACTIVE : STATUS_INACTIVE);
          this.notify(activate ? 'Usuario activado' : 'Usuario desactivado');
          void this.load();
        } catch (error) {
          this.notify(errorMessage(error, 'No se pudo cambiar el estado'));
        }
      });
  }

  /** Avisa si el correo salió; sin correo configurado (desarrollo) muestra el enlace para copiarlo. */
  private reportAccessLink(result: AccessLinkResult, user: UserModel, kind: 'invite' | 'reset', prefix: string | null): void {
    const what = kind === 'invite' ? 'la invitación' : 'el enlace para restablecer la contraseña';
    const lead = prefix ? `${prefix}. ` : '';

    if (result.sent) {
      this.notify(`${lead}Se envió ${what} a ${user.email}.`);
    } else if (result.link) {
      this.dialog.open(AccessLinkDialogComponent, {
        width: '580px',
        data: {
          title: prefix ?? (kind === 'invite' ? 'Invitación generada' : 'Enlace generado'),
          name: user.name,
          link: result.link,
        },
      });
    } else {
      this.notify(`${lead}No se pudo enviar ${what}. Revisa la configuración del correo e inténtalo de nuevo.`);
    }
  }

  private notify(message: string): void {
    this.snackBar.open(message, 'Cerrar', { duration: 5000 });
  }
}
