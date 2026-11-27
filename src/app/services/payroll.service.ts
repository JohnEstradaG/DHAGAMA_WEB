import { inject, Injectable } from '@angular/core';
import { RequestService } from './request.service';
import { toParams } from './catalogs.service';
import { camelize } from '../shared/format';
import { PayrollPaymentsPage, PayrollPending, PayrollTravel, PayrollType, Setting } from '../models/business.model';

export interface PaymentFilters {
  type: '' | PayrollType;
  idPerson: number;
  from: string;
  to: string;
}

@Injectable({ providedIn: 'root' })
export class PayrollService {
  private readonly request = inject(RequestService);

  async getPending(type: PayrollType): Promise<PayrollPending[]> {
    const res = await this.request.requestGet<unknown>(`/payroll/${type}/pending`);
    return camelize<PayrollPending[]>(res.response);
  }

  async getPersonTravels(type: PayrollType, idPerson: number, onlyPending = true): Promise<PayrollTravel[]> {
    const res = await this.request.requestGet<unknown>(`/payroll/${type}/${idPerson}/travels`, toParams({ onlyPending: onlyPending ? '1' : '0' }));
    return camelize<PayrollTravel[]>(res.response);
  }

  /** Paga todos los viajes pendientes de la persona. El monto debe ser igual al pendiente. */
  async pay(type: PayrollType, idPerson: number, amount: number): Promise<number> {
    const res = await this.request.requestPost<{ id: number }>(`/payroll/${type}/${idPerson}/pay`, { amount });
    return res.response.id;
  }

  async getPayments(page: number, size: number, filters: PaymentFilters): Promise<PayrollPaymentsPage> {
    const res = await this.request.requestGet<unknown>('/payroll/payments', toParams({ page, size, ...filters }));
    return camelize<PayrollPaymentsPage>(res.response);
  }

  async getPaymentTravels(idPayment: number): Promise<PayrollTravel[]> {
    const res = await this.request.requestGet<unknown>(`/payroll/payments/${idPayment}/travels`);
    return camelize<PayrollTravel[]>(res.response);
  }
}

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly request = inject(RequestService);

  async getAll(): Promise<Setting[]> {
    const res = await this.request.requestGet<unknown>('/settings');
    return camelize<Setting[]>(res.response);
  }

  async update(code: string, value: number): Promise<Setting> {
    const res = await this.request.requestPut<unknown>(`/settings/${code}`, { value });
    return camelize<Setting>(res.response);
  }
}