import { Tone } from '../shared/tone';

// ---------------------------------------------------------------- catálogos

export interface Client {
  id: number;
  name: string;
  contactName: string | null;
  phone: string | null;
  creditDays: number;
  idStatus: number;
}

export type DestinationType = 'delivery' | 'load';
export const DESTINATION_TYPE_LABEL: Record<DestinationType, string> = { delivery: 'Entrega', load: 'Carga' };

export interface Destination {
  id: number;
  shortName: string;
  address: string | null;
  type: DestinationType;
  idStatus: number;
}

export type OwnerType = 'internal' | 'third' | 'external';
export const OWNER_TYPE_LABEL: Record<OwnerType, string> = { internal: 'Interno', third: 'Tercero', external: 'Externo' };

export interface Owner {
  id: number;
  name: string;
  phone: string | null;
  commission: number;
  type: OwnerType;
  idStatus: number;
}

export interface Operator {
  id: number;
  name: string;
  middleName: string | null;
  lastName: string | null;
  email: string | null;
  licenseNumber: string | null;
  phone: string | null;
  photoPath: string | null;
  idStatus: number;
}

export interface Unit {
  id: number;
  plates: string;
  brand: string | null;
  model: string | null;
  loadCapacity: string | null;
  color: string | null;
  year: number | null;
  description: string | null;
  idUnitType: number;
  unitType: string;
  idOwner: number;
  ownerName: string;
  idStatus: number;
}

export interface Rate {
  id: number;
  name: string;
  idClient: number;
  clientName: string;
  idDeliveryDestination: number;
  deliveryDestinationName: string;
  idUnitType: number;
  unitType: string;
  amount: number;
  driverPayment: number;
  idStatus: number;
}

export interface Lookup {
  id: number;
  name: string;
}

export interface ExpenseType extends Lookup {
  appliesRetention: number;
  requiresComment: number;
}

export interface Lookups {
  unitTypes: Lookup[];
  expenseTypes: ExpenseType[];
  travelStatuses: Lookup[];
  billStatuses: Lookup[];
  roles: Lookup[];
}

// ---------------------------------------------------------------- viajes

export type TripType = 'local' | 'foreign';
export const TRIP_TYPE_LABEL: Record<TripType, string> = { local: 'Local', foreign: 'Foráneo' };

/** 1 Capturado, 2 Foliado, 3 Facturado, 4 No se factura. */
export const TRAVEL_STATUS: Record<number, { label: string; tone: Tone }> = {
  1: { label: 'Capturado', tone: 'neutral' },
  2: { label: 'Foliado', tone: 'blue' },
  3: { label: 'Facturado', tone: 'green' },
  4: { label: 'No se factura', tone: 'violet' },
};

export interface TravelExpense {
  id: number;
  idTravel: number;
  idExpenseType: number;
  expenseType: string;
  amount: number;
  ivaAmount: number;
  retentionAmount: number;
  total: number;
  comment: string | null;
  createdAt: string;
}

export interface Travel {
  id: number;
  tripType: TripType;
  idRate: number;
  rateName: string;
  idClient: number;
  clientName: string;
  idUnit: number;
  unitPlates: string;
  idOwner: number;
  ownerName: string;
  idDeliveryDestination: number;
  deliveryDestinationName: string;
  idLoadDestination: number;
  loadDestinationName: string;
  idOperator: number;
  operatorName: string;
  uploadDate: string;
  deliveryDate: string;
  periodMonth: number;
  tripAmount: number;
  tripIva: number;
  tripRetention: number;
  tripTotal: number;
  expensesAmount: number;
  expensesIva: number;
  expensesRetention: number;
  expensesTotal: number;
  iva: number;
  retention: number;
  total: number;
  driverPay: number;
  ownerPay: number;
  idTravelStatus: number;
  travelStatus: string;
  invoiceFolio: string | null;
  idBill: number | null;
  billInvoiceNumber: string | null;
  driverPaid: number;
  ownerPaid: number;
  expenses?: TravelExpense[];
}

export interface TravelFormValue {
  tripType: TripType;
  idRate: number;
  idUnit: number;
  idLoadDestination: number;
  idOperator: number;
  uploadDate: string;
  deliveryDate: string;
  periodMonth: number;
}

export interface TravelFilters {
  search: string;
  idTravelStatus: number;
  idClient: number;
  idUnit: number;
  idDeliveryDestination: number;
  idOperator: number;
  periodMonth: number;
  from: string;
  to: string;
}

export interface TravelsPage {
  items: Travel[];
  total: number;
  sums: { tripTotal: number; expensesTotal: number; total: number };
}

// ---------------------------------------------------------------- facturas

export type BillingType = 'billable' | 'non_billable';
export const BILLING_TYPE_LABEL: Record<BillingType, string> = { billable: 'Facturable', non_billable: 'No se factura' };

/** 1 Creada, 2 Por vencer, 3 Vencida, 4 Pagada, 5 Cancelada. */
export const BILL_STATUS: Record<number, { label: string; tone: Tone }> = {
  1: { label: 'Creada', tone: 'blue' },
  2: { label: 'Por vencer', tone: 'amber' },
  3: { label: 'Vencida', tone: 'red' },
  4: { label: 'Pagada', tone: 'green' },
  5: { label: 'Cancelada', tone: 'neutral' },
};

export interface BillPayment {
  id: number;
  idBill: number;
  amount: number;
  paidAt: string;
}

export interface Bill {
  id: number;
  invoiceNumber: string;
  billingType: BillingType;
  idClient: number;
  clientName: string;
  invoiceDate: string;
  counterReceiptDate: string | null;
  paymentDate: string;
  week: string | null;
  daysToDue: number;
  travelsCount: number;
  total: number;
  paid: number;
  balance: number;
  storedStatus: number;
  idStatus: number;
  cancelledAt: string | null;
  travels?: Travel[];
  payments?: BillPayment[];
}

export interface BillFormValue {
  invoiceNumber: string;
  billingType: BillingType;
  idClient: number;
  invoiceDate: string;
  counterReceiptDate: string | null;
  week: string | null;
}

export interface BillFilters {
  search: string;
  idClient: number;
  idStatus: number;
  week: string;
  from: string;
  to: string;
}

export interface BillsPage {
  items: Bill[];
  total: number;
  sums: { total: number; paid: number; balance: number };
}

export interface ClientBalance {
  idClient: number;
  clientName: string;
  billsCount: number;
  balance: number;
}

// ---------------------------------------------------------------- nómina

export type PayrollType = 'driver' | 'owner';
export const PAYROLL_TYPE_LABEL: Record<PayrollType, string> = { driver: 'Operador', owner: 'Propietario' };

export interface PayrollPending {
  idPerson: number;
  personName: string;
  travelsCount: number;
  amount: number;
}

export interface PayrollTravel extends Travel {
  pay: number;
  paidAmount?: number;
}

export interface PayrollPayment {
  id: number;
  type: PayrollType;
  idOperator: number | null;
  idOwner: number | null;
  personName: string;
  amount: number;
  paidAt: string;
  travelsCount: number;
}

export interface PayrollPaymentsPage {
  items: PayrollPayment[];
  total: number;
  sumAmount: number;
}

export interface Setting {
  code: string;
  value: number;
  description: string;
  updatedAt: string;
}
