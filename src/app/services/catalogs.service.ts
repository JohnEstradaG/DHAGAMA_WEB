import { inject, Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { RequestService } from './request.service';
import { camelize } from '../shared/format';
import { Lookups } from '../models/business.model';

export type CatalogPath = 'clients' | 'destinations' | 'owners' | 'operators' | 'units' | 'rates';

/** Parámetros de consulta sin los vacíos (texto vacío, 0, null). */
export const toParams = (values: Record<string, string | number | null | undefined>): HttpParams => {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== '' && value !== 0 && value !== null && value !== undefined) params = params.set(key, value);
  }
  return params;
};

/** Los seis catálogos tienen las mismas operaciones: lista, detalle, alta, edición y cambio de estado. */
@Injectable({ providedIn: 'root' })
export class CatalogsService {
  private readonly request = inject(RequestService);
  private lookups: Promise<Lookups> | null = null;

  async getAll<T>(path: CatalogPath, filters: { search?: string; status?: number; [key: string]: string | number | undefined } = {}): Promise<T[]> {
    const res = await this.request.requestGet<unknown[]>(`/${path}`, toParams(filters));
    return camelize<T[]>(res.response);
  }

  async create<T>(path: CatalogPath, body: object): Promise<T> {
    const res = await this.request.requestPost<unknown>(`/${path}`, body);
    return camelize<T>(res.response);
  }

  async update<T>(path: CatalogPath, id: number, body: object): Promise<T> {
    const res = await this.request.requestPut<unknown>(`/${path}/${id}`, body);
    return camelize<T>(res.response);
  }

  /** 1 activar, 2 desactivar, 3 eliminar. */
  async setStatus(path: CatalogPath, id: number, idStatus: 1 | 2 | 3): Promise<void> {
    await this.request.requestPut<unknown>(`/${path}/${id}/status`, { idStatus });
  }

  /** Listas fijas (tipos de unidad y de gasto, estados). Se piden una sola vez. */
  getLookups(): Promise<Lookups> {
    this.lookups ??= this.request
      .requestGet<unknown>('/lookups')
      .then((res) => camelize<Lookups>(res.response))
      .catch((error) => {
        this.lookups = null;
        throw error;
      });
    return this.lookups;
  }
}