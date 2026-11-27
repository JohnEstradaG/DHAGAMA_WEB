import { inject, Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { RequestService } from './request.service';
import { AccessLinkResult, RoleModel, userAdapter, UserDto, UserFormValue, UserModel } from '../models/user.model';

export interface UsersPage {
  items: UserModel[];
  total: number;
}

export interface UsersQuery {
  page: number;
  size: number;
  search: string;
  /** 0 = todos, 1 = activos, 2 = inactivos */
  status: number;
}

export interface CreatedUser {
  user: UserModel;
  accessLink: AccessLinkResult;
}

export interface SentAccessLink {
  /** invite: el usuario aún no tiene contraseña. reset: restablecimiento. */
  kind: 'invite' | 'reset';
  accessLink: AccessLinkResult;
}

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly requestService = inject(RequestService);
  private readonly basePath = '/users';

  async getAll(query: UsersQuery): Promise<UsersPage> {
    const params = new HttpParams()
      .set('page', query.page)
      .set('size', query.size)
      .set('search', query.search)
      .set('status', query.status);
    const res = await this.requestService.requestGet<{ items: UserDto[]; total: number }>(this.basePath, params);
    return { items: res.response.items.map(userAdapter), total: res.response.total };
  }

  async getRoles(): Promise<RoleModel[]> {
    const res = await this.requestService.requestGet<RoleModel[]>(`${this.basePath}/roles`);
    return res.response;
  }

  /** Crea el usuario sin contraseña; la API le envía la invitación por correo. */
  async create(value: UserFormValue): Promise<CreatedUser> {
    const res = await this.requestService.requestPost<{ user: UserDto; accessLink: AccessLinkResult }>(this.basePath, value);
    return { user: userAdapter(res.response.user), accessLink: res.response.accessLink };
  }

  async update(id: number, value: UserFormValue): Promise<UserModel> {
    const res = await this.requestService.requestPut<UserDto>(`${this.basePath}/${id}`, value);
    return userAdapter(res.response);
  }

  async setStatus(id: number, idStatus: number): Promise<UserModel> {
    const res = await this.requestService.requestPut<UserDto>(`${this.basePath}/${id}/status`, { idStatus });
    return userAdapter(res.response);
  }

  /** Reenvía la invitación o envía un enlace para restablecer la contraseña. */
  async sendAccessLink(id: number): Promise<SentAccessLink> {
    const res = await this.requestService.requestPost<SentAccessLink>(`${this.basePath}/${id}/access-link`, {});
    return res.response;
  }
}
