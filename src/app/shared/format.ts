/** Convierte las claves de la API (snake_case) a camelCase, también en objetos y listas anidados. */
export const camelize = <T>(value: unknown): T => {
  if (Array.isArray(value)) return value.map((item) => camelize(item)) as T;
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase()), camelize(item)]),
    ) as T;
  }
  return value as T;
};

export const MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export const monthName = (month: number): string => MONTHS[month - 1] ?? '';

const MONEY = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

/** $1,234.56 */
export const money = (value: number | null | undefined): string => MONEY.format(value ?? 0);

/** 'AAAA-MM-DD' a 'dd/MM/aaaa', sin pasar por Date para que la zona horaria no cambie el día. */
export const formatDate = (value: string | null | undefined): string => {
  if (!value) return '';
  const [year, month, day] = value.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
};

/** Fecha y hora de un instante de la API (ISO) en hora local. */
export const formatDateTime = (value: string | Date | null | undefined): string => {
  if (!value) return '';
  return new Date(value).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
};

/** Fecha local de hoy como 'AAAA-MM-DD' (valor de un input type="date"). */
export const today = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Primer día del mes actual como 'AAAA-MM-DD'. */
export const firstOfMonth = (): string => `${today().slice(0, 8)}01`;

/** Nombre completo con los datos que haya. */
export const fullName = (...parts: (string | null | undefined)[]): string => parts.filter(Boolean).join(' ');
