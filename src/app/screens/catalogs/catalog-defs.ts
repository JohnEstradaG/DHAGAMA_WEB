import { CatalogPath } from '../../services/catalogs.service';
import { DESTINATION_TYPE_LABEL, DestinationType, OWNER_TYPE_LABEL, OwnerType } from '../../models/business.model';
import { fullName, money } from '../../shared/format';

/** De dónde salen las opciones de una lista desplegable. */
export type OptionsSource = 'owners' | 'unitTypes' | 'clients' | 'deliveryDestinations';

export interface Option {
  value: string | number;
  label: string;
}

export interface FieldDef {
  key: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'email' | 'tel';
  required?: boolean;
  maxLength?: number;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  /** Opciones fijas. */
  options?: Option[];
  /** Opciones que vienen de otro catálogo. */
  source?: OptionsSource;
  /** El texto se guarda en mayúsculas. */
  upper?: boolean;
  /** Ocupa el ancho completo del formulario. */
  full?: boolean;
}

export interface ColumnDef {
  key: string;
  label: string;
  /** Texto de la celda. Si no se indica, se muestra el valor del campo. */
  format?: (row: any) => string;
  align?: 'end';
}

export interface CatalogDef {
  path: CatalogPath;
  title: string;
  subtitle: string;
  /** "cliente", "unidad"... para los mensajes. */
  singular: string;
  /** Género para los mensajes: "el cliente" / "la unidad". */
  article: 'el' | 'la';
  icon: string;
  searchHint: string;
  columns: ColumnDef[];
  fields: FieldDef[];
  /** Nombre del registro para mostrarlo en mensajes y confirmaciones. */
  rowName: (row: any) => string;
}

const enumOptions = (labels: Record<string, string>): Option[] => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const CATALOGS: Record<string, CatalogDef> = {
  clients: {
    path: 'clients',
    title: 'Clientes',
    subtitle: 'Empresas a las que se les presta el servicio de transporte.',
    singular: 'cliente',
    article: 'el',
    icon: 'groups',
    searchHint: 'Buscar por nombre o contacto',
    columns: [
      { key: 'name', label: 'Nombre' },
      { key: 'contactName', label: 'Contacto' },
      { key: 'phone', label: 'Teléfono' },
      { key: 'creditDays', label: 'Días de crédito', align: 'end' },
    ],
    fields: [
      { key: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 150, full: true },
      { key: 'contactName', label: 'Contacto', type: 'text', maxLength: 150 },
      { key: 'phone', label: 'Teléfono', type: 'tel', maxLength: 20 },
      { key: 'creditDays', label: 'Días de crédito', type: 'number', required: true, min: 0, max: 365, step: 1, hint: 'Se suman a la fecha de factura para calcular la fecha de pago.' },
    ],
    rowName: (r) => r.name,
  },
  destinations: {
    path: 'destinations',
    title: 'Destinos',
    subtitle: 'Lugares de carga y de entrega de los viajes.',
    singular: 'destino',
    article: 'el',
    icon: 'place',
    searchHint: 'Buscar por nombre o dirección',
    columns: [
      { key: 'shortName', label: 'Nombre corto' },
      { key: 'address', label: 'Dirección' },
      { key: 'type', label: 'Tipo', format: (r) => DESTINATION_TYPE_LABEL[r.type as DestinationType] ?? r.type },
    ],
    fields: [
      { key: 'shortName', label: 'Nombre corto', type: 'text', required: true, maxLength: 100 },
      { key: 'type', label: 'Tipo', type: 'select', required: true, options: enumOptions(DESTINATION_TYPE_LABEL) },
      { key: 'address', label: 'Dirección', type: 'text', maxLength: 255, full: true },
    ],
    rowName: (r) => r.shortName,
  },
  owners: {
    path: 'owners',
    title: 'Propietarios',
    subtitle: 'Dueños de las unidades. Su comisión se descuenta en los viajes locales.',
    singular: 'propietario',
    article: 'el',
    icon: 'business_center',
    searchHint: 'Buscar por nombre',
    columns: [
      { key: 'name', label: 'Nombre' },
      { key: 'phone', label: 'Teléfono' },
      { key: 'type', label: 'Tipo', format: (r) => OWNER_TYPE_LABEL[r.type as OwnerType] ?? r.type },
      { key: 'commission', label: 'Comisión', align: 'end', format: (r) => `${r.commission} %` },
    ],
    fields: [
      { key: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 150, full: true },
      { key: 'phone', label: 'Teléfono', type: 'tel', maxLength: 20 },
      { key: 'type', label: 'Tipo', type: 'select', required: true, options: enumOptions(OWNER_TYPE_LABEL) },
      { key: 'commission', label: 'Comisión (%)', type: 'number', required: true, min: 0, max: 100, step: 0.01, hint: 'Porcentaje del monto del viaje que se descuenta en viajes locales.' },
    ],
    rowName: (r) => r.name,
  },
  operators: {
    path: 'operators',
    title: 'Operadores',
    subtitle: 'Choferes que realizan los viajes.',
    singular: 'operador',
    article: 'el',
    icon: 'airline_seat_recline_normal',
    searchHint: 'Buscar por nombre o licencia',
    columns: [
      { key: 'name', label: 'Nombre', format: (r) => fullName(r.name, r.middleName, r.lastName) },
      { key: 'licenseNumber', label: 'Licencia' },
      { key: 'phone', label: 'Teléfono' },
      { key: 'email', label: 'Correo' },
    ],
    fields: [
      { key: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 100, full: true },
      { key: 'middleName', label: 'Apellido paterno', type: 'text', maxLength: 100 },
      { key: 'lastName', label: 'Apellido materno', type: 'text', maxLength: 100 },
      { key: 'licenseNumber', label: 'Número de licencia', type: 'text', maxLength: 50 },
      { key: 'phone', label: 'Teléfono', type: 'tel', maxLength: 20 },
      { key: 'email', label: 'Correo electrónico', type: 'email', maxLength: 255, full: true },
    ],
    rowName: (r) => fullName(r.name, r.middleName, r.lastName),
  },
  units: {
    path: 'units',
    title: 'Unidades',
    subtitle: 'Vehículos con los que se hacen los viajes. Cada una pertenece a un propietario.',
    singular: 'unidad',
    article: 'la',
    icon: 'directions_bus',
    searchHint: 'Buscar por placas, marca o propietario',
    columns: [
      { key: 'plates', label: 'Placas' },
      { key: 'unitType', label: 'Tipo' },
      { key: 'brand', label: 'Marca' },
      { key: 'model', label: 'Modelo' },
      { key: 'year', label: 'Año' },
      { key: 'color', label: 'Color' },
      { key: 'loadCapacity', label: 'Capacidad' },
      { key: 'ownerName', label: 'Propietario' },
    ],
    fields: [
      { key: 'plates', label: 'Placas', type: 'text', required: true, maxLength: 20, upper: true },
      { key: 'idUnitType', label: 'Tipo de unidad', type: 'select', required: true, source: 'unitTypes' },
      { key: 'idOwner', label: 'Propietario', type: 'select', required: true, source: 'owners' },
      { key: 'brand', label: 'Marca', type: 'text', maxLength: 100 },
      { key: 'model', label: 'Modelo', type: 'text', maxLength: 50, hint: 'Para dar información al cliente (operador y unidad).' },
      { key: 'color', label: 'Color', type: 'text', maxLength: 50 },
      { key: 'year', label: 'Año', type: 'number', min: 1980, max: 2100, step: 1 },
      { key: 'loadCapacity', label: 'Capacidad de carga', type: 'text', maxLength: 50 },
      { key: 'description', label: 'Descripción', type: 'text', maxLength: 255, full: true },
    ],
    rowName: (r) => r.plates,
  },
  rates: {
    path: 'rates',
    title: 'Tarifas',
    subtitle: 'Lo que se cobra por viaje a cada cliente según el destino y el tipo de unidad.',
    singular: 'tarifa',
    article: 'la',
    icon: 'sell',
    searchHint: 'Buscar por nombre, cliente o destino',
    columns: [
      { key: 'name', label: 'Nombre' },
      { key: 'clientName', label: 'Cliente' },
      { key: 'deliveryDestinationName', label: 'Destino de entrega' },
      { key: 'unitType', label: 'Unidad' },
      { key: 'amount', label: 'Monto', align: 'end', format: (r) => money(r.amount) },
      { key: 'driverPayment', label: 'Pago al operador', align: 'end', format: (r) => money(r.driverPayment) },
    ],
    fields: [
      { key: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 150, full: true },
      { key: 'idClient', label: 'Cliente', type: 'select', required: true, source: 'clients' },
      { key: 'idDeliveryDestination', label: 'Destino de entrega', type: 'select', required: true, source: 'deliveryDestinations' },
      { key: 'idUnitType', label: 'Tipo de unidad', type: 'select', required: true, source: 'unitTypes' },
      { key: 'amount', label: 'Monto del viaje', type: 'number', required: true, min: 0, step: 0.01, hint: 'Sin IVA.' },
      { key: 'driverPayment', label: 'Pago al operador', type: 'number', required: true, min: 0, step: 0.01, hint: 'En viajes locales. En foráneos se calcula con un porcentaje.' },
    ],
    rowName: (r) => r.name,
  },
};
