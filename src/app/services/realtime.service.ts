import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, filter, Observable, Subject } from 'rxjs';
import type { Socket } from 'socket.io-client';

/** Igual que en la API (realtime.service.ts). */
export type Topic = 'travels' | 'bills' | 'payroll' | 'catalogs' | 'users';

export interface ChangeEvent {
  topics: Topic[];
  recordId?: number;
  userName?: string;
  /** true cuando el socket se reconecta: pudo perderse algún aviso, conviene recargar. */
  reconnected?: boolean;
}

/**
 * Dirección del servidor de tiempo real (dhagama_socket):
 * - Desarrollo (`ng serve`, 4201) y detrás de Tailscale o Cloudflare: la misma dirección de la web;
 *   el proxy o el túnel manda /socket.io al puerto 3002.
 * - Abriendo directo la API en la máquina de la tienda (puerto 3001): el mismo equipo, puerto 3002.
 *   La cookie de sesión se envía igual porque las cookies no distinguen puertos.
 */
const socketUrl = (): string | undefined =>
  location.port === '3001' ? `${location.protocol}//${location.hostname}:3002` : undefined;

/**
 * Tiempo real con Socket.IO. La API avisa al servidor dhagama_socket qué cambió ("viajes",
 * "facturas"...) y él lo reenvía aquí; cada pantalla vuelve a pedir sus datos a la API.
 * El socket valida la misma sesión que la API. La librería se carga solo después de iniciar sesión,
 * para no hacer más pesada la primera carga.
 */
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private socket: Socket | null = null;
  private connecting: Promise<void> | null = null;
  private readonly events = new Subject<ChangeEvent>();
  private readonly sessionChecks = new Subject<void>();

  /** La API pidió revisar la sesión (desactivaron al usuario, cambió su rol o su contraseña). */
  readonly sessionCheck$ = this.sessionChecks.asObservable();

  /** Si hay conexión en vivo. */
  readonly connected = signal(false);
  /** Se perdió la conexión (no cuenta los primeros segundos mientras se conecta). */
  readonly lost = signal(false);

  /** Id del socket: la API no le avisa a la pestaña que hizo el cambio. */
  get socketId(): string | null {
    return this.socket?.connected ? (this.socket.id ?? null) : null;
  }

  connect(): Promise<void> {
    if (this.socket || this.connecting) return this.connecting ?? Promise.resolve();
    this.connecting = import('socket.io-client')
      .then(({ io }) => {
        const url = socketUrl();
        const options = { path: '/socket.io', withCredentials: true };
        const socket = url ? io(url, options) : io(options);
        let wasConnected = false;
        socket.on('connect', () => {
          this.connected.set(true);
          this.lost.set(false);
          if (wasConnected) this.events.next({ topics: ['travels', 'bills', 'payroll', 'catalogs', 'users'], reconnected: true });
          wasConnected = true;
        });
        const drop = () => {
          this.connected.set(false);
          this.lost.set(true);
        };
        socket.on('disconnect', drop);
        socket.on('connect_error', drop);
        socket.on('changed', (event: ChangeEvent) => this.events.next(event));
        socket.on('session-check', () => this.sessionChecks.next());
        this.socket = socket;
      })
      .catch((error) => console.error('No se pudo iniciar el tiempo real', error))
      .finally(() => (this.connecting = null));
    return this.connecting;
  }

  /** Se llama al cerrar sesión. */
  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
    this.connected.set(false);
    this.lost.set(false);
  }

  /** Avisos de los temas indicados. */
  changes(...topics: Topic[]): Observable<ChangeEvent> {
    return this.events.pipe(filter((event) => event.topics.some((t) => topics.includes(t))));
  }

  /**
   * Para pantallas: ejecuta `reload` cuando cambia alguno de los temas, agrupando avisos seguidos
   * (un pago de nómina avisa nómina y viajes a la vez) y dejando de escuchar al salir de la pantalla.
   * Llamar dentro de un contexto de inyección (constructor o inicializador de campo).
   */
  watch(topics: Topic[], reload: (event: ChangeEvent) => void, destroyRef = inject(DestroyRef)): void {
    this.changes(...topics)
      .pipe(debounceTime(300), takeUntilDestroyed(destroyRef))
      .subscribe(reload);
  }
}
