import { inject, Injectable } from '@angular/core';
import { RequestService } from './request.service';
import { toParams } from './catalogs.service';
import { camelize } from '../shared/format';
import { Bill, BillFilters, BillFormValue, BillsPage, ClientBalance, Travel } from '../models/business.model';

export const EMPTY_BILL_FILTERS: BillFilters = { search: '', idClient: 0, idStatus: 0, week: '', from: '', to: '' };

@Injectable({ providedIn: 'root' })
export class BillsService {
  private readonly request = inject(RequestService);

  async getPage(page: number, size: number, filters: BillFilters): Promise<BillsPage> {
    const res = await this.request.requestGet<unknown>('/bills', toParams({ page, size, ...filters }));
    return camelize<BillsPage>(res.response);
  }

  async getOne(id: number): Promise<Bill> {
    const res = await this.request.requestGet<unknown>(`/bills/${id}`);
    return camelize<Bill>(res.response);
  }

  async create(value: BillFormValue): Promise<Bill> {
    const res = await this.request.requestPost<unknown>('/bills', value);
    return camelize<Bill>(res.response);
  }

  async update(id: number, value: Omit<BillFormValue, 'invoiceNumber' | 'idClient'>): Promise<Bill> {
    const res = await this.request.requestPut<unknown>(`/bills/${id}`, value);
    return camelize<Bill>(res.response);
  }

  async markDue(id: number): Promise<Bill> {
    const res = await this.request.requestPut<unknown>(`/bills/${id}/mark-due`, {});
    return camelize<Bill>(res.response);
  }

  async cancel(id: number): Promise<Bill> {
    const res = await this.request.requestPut<unknown>(`/bills/${id}/cancel`, {});
    return camelize<Bill>(res.response);
  }

  async getAvailableTravels(id: number): Promise<Travel[]> {
    const res = await this.request.requestGet<unknown>(`/bills/${id}/available-travels`);
    return camelize<Travel[]>(res.response);
  }

  async addTravel(id: number, idTravel: number): Promise<Bill> {
    const res = await this.request.requestPost<unknown>(`/bills/${id}/travels`, { idTravel });
    return camelize<Bill>(res.response);
  }

  async removeTravel(id: number, idTravel: number): Promise<Bill> {
    const res = await this.request.requestDelete<unknown>(`/bills/${id}/travels/${idTravel}`);
    return camelize<Bill>(res.response);
  }

  async addPayment(id: number, amount: number): Promise<Bill> {
    const res = await this.request.requestPost<unknown>(`/bills/${id}/payments`, { amount });
    return camelize<Bill>(res.response);
  }

  async getClientsBalance(): Promise<ClientBalance[]> {
    const res = await this.request.requestGet<unknown>('/reports/clients-balance');
    return camelize<ClientBalance[]>(res.response);
  }

  async getClientBills(idClient: number): Promise<Bill[]> {
    const res = await this.request.requestGet<unknown>(`/reports/clients/${idClient}/bills`);
    return camelize<Bill[]>(res.response);
  }
}