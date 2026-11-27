import { inject, Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { RequestService } from './request.service';
import { LoginLogDto, loginLogAdapter, LoginLogModel } from '../models/login-log.model';

export interface LoginLogPage {
  items: LoginLogModel[];
  total: number;
}

export interface LoginLogQuery {
  page: number;
  size: number;
  search: string;
  /** Vacío = todos los eventos */
  event: string;
}

@Injectable({ providedIn: 'root' })
export class LoginLogService {
  private readonly requestService = inject(RequestService);

  async getAll(query: LoginLogQuery): Promise<LoginLogPage> {
    const params = new HttpParams()
      .set('page', query.page)
      .set('size', query.size)
      .set('search', query.search)
      .set('event', query.event);
    const res = await this.requestService.requestGet<{ items: LoginLogDto[]; total: number }>('/login-log', params);
    return { items: res.response.items.map(loginLogAdapter), total: res.response.total };
  }
}
