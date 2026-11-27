import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { lastValueFrom } from 'rxjs';
import { ResponseModel } from '../models/response.model';
import { environment } from '../../environments/environment';
import { RealtimeService } from './realtime.service';

/** Cliente HTTP único hacia la API. Envía la cookie de sesión en cada petición. */
@Injectable({ providedIn: 'root' })
export class RequestService {
  private readonly http = inject(HttpClient);
  private readonly realtime = inject(RealtimeService);

  /** X-Socket-Id: la API no le avisa en tiempo real a esta misma pestaña de los cambios que ella hizo. */
  private options(params?: HttpParams) {
    const socketId = this.realtime.socketId;
    const headers = socketId ? new HttpHeaders({ 'X-Socket-Id': socketId }) : undefined;
    return { withCredentials: true, params, headers };
  }

  private path(uri: string): string {
    return environment.host + uri;
  }

  requestGet<T>(uri: string, params?: HttpParams): Promise<ResponseModel<T>> {
    return lastValueFrom(this.http.get<ResponseModel<T>>(this.path(uri), this.options(params)));
  }

  requestPost<T, P = unknown>(uri: string, data: P): Promise<ResponseModel<T>> {
    return lastValueFrom(this.http.post<ResponseModel<T>>(this.path(uri), data, this.options()));
  }

  requestPut<T, P = unknown>(uri: string, data: P): Promise<ResponseModel<T>> {
    return lastValueFrom(this.http.put<ResponseModel<T>>(this.path(uri), data, this.options()));
  }

  requestDelete<T>(uri: string, params?: HttpParams): Promise<ResponseModel<T>> {
    return lastValueFrom(this.http.delete<ResponseModel<T>>(this.path(uri), this.options(params)));
  }
}
