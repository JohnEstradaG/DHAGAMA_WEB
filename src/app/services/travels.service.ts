import { inject, Injectable } from '@angular/core';
import { RequestService } from './request.service';
import { toParams } from './catalogs.service';
import { camelize } from '../shared/format';
import { Travel, TravelExpense, TravelFilters, TravelFormValue, TravelsPage } from '../models/business.model';

export const EMPTY_TRAVEL_FILTERS: TravelFilters = {
  search: '',
  idTravelStatus: 0,
  idClient: 0,
  idUnit: 0,
  idDeliveryDestination: 0,
  idOperator: 0,
  periodMonth: 0,
  from: '',
  to: '',
};

@Injectable({ providedIn: 'root' })
export class TravelsService {
  private readonly request = inject(RequestService);

  async getPage(page: number, size: number, filters: TravelFilters): Promise<TravelsPage> {
    const res = await this.request.requestGet<unknown>('/travels', toParams({ page, size, ...filters }));
    return camelize<TravelsPage>(res.response);
  }

  async getOne(id: number): Promise<Travel> {
    const res = await this.request.requestGet<unknown>(`/travels/${id}`);
    return camelize<Travel>(res.response);
  }

  async create(value: TravelFormValue): Promise<Travel> {
    const res = await this.request.requestPost<unknown>('/travels', value);
    return camelize<Travel>(res.response);
  }

  async update(id: number, value: TravelFormValue): Promise<Travel> {
    const res = await this.request.requestPut<unknown>(`/travels/${id}`, value);
    return camelize<Travel>(res.response);
  }

  async remove(id: number): Promise<void> {
    await this.request.requestDelete<unknown>(`/travels/${id}`);
  }

  async setFolio(id: number, folio: string): Promise<Travel> {
    const res = await this.request.requestPut<unknown>(`/travels/${id}/folio`, { folio });
    return camelize<Travel>(res.response);
  }

  async addExpense(id: number, value: { idExpenseType: number; amount: number; comment: string | null }): Promise<Travel & { expenses: TravelExpense[] }> {
    const res = await this.request.requestPost<unknown>(`/travels/${id}/expenses`, value);
    return camelize<Travel & { expenses: TravelExpense[] }>(res.response);
  }
}