import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { LOGIN_EVENT_LABEL, LoginEvent, LoginLogModel } from '../../models/login-log.model';
import { LoginLogService } from '../../services/login-log.service';
import { errorMessage } from '../../shared/error-message';
import { BadgeComponent, BadgeTone } from '../../shared/badge';
import { PageHeaderComponent } from '../../shared/page-header';
import { SPANISH_PAGINATOR } from '../../shared/paginator-intl';
import { RealtimeService } from '../../services/realtime.service';

@Component({
  selector: 'app-login-log',
  templateUrl: './login-log.html',
  providers: [SPANISH_PAGINATOR],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    DatePipe,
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
export class LoginLogComponent implements OnInit {
  private readonly loginLogService = inject(LoginLogService);
  private readonly snackBar = inject(MatSnackBar);
  /** Tiempo real: si otro usuario cambia algo, se recarga. */
  private readonly live = inject(RealtimeService).watch(['users'], () => void this.load());
  private readonly destroyRef = inject(DestroyRef);

  protected readonly columns = ['date', 'event', 'user', 'client', 'ip'];
  protected readonly events = Object.entries(LOGIN_EVENT_LABEL) as [LoginEvent, string][];

  protected label(event: LoginEvent): string {
    return LOGIN_EVENT_LABEL[event];
  }

  protected readonly rows = signal<LoginLogModel[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly page = signal(0);
  protected readonly size = signal(20);

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly eventControl = new FormControl('', { nonNullable: true });

  ngOnInit(): void {
    this.searchControl.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reloadFromStart());
    this.eventControl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.reloadFromStart());

    void this.load();
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
    void this.load();
  }

  protected refresh(): void {
    void this.load();
  }

  /** Color de la etiqueta según la gravedad del evento. */
  protected tone(event: LoginEvent): BadgeTone {
    switch (event) {
      case 'success':
        return 'success';
      case 'wrong_password':
      case 'unknown_user':
      case 'not_activated':
        return 'warning';
      case 'locked':
        return 'danger';
      default:
        return 'neutral';
    }
  }

  private reloadFromStart(): void {
    this.page.set(0);
    void this.load();
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await this.loginLogService.getAll({
        page: this.page(),
        size: this.size(),
        search: this.searchControl.value.trim(),
        event: this.eventControl.value,
      });
      this.rows.set(result.items);
      this.total.set(result.total);
    } catch (error) {
      this.snackBar.open(errorMessage(error, 'No se pudo cargar la bitácora'), 'Cerrar', { duration: 4000 });
    } finally {
      this.loading.set(false);
    }
  }
}
