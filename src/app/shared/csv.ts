/**
 * Lectura de archivos CSV como los guarda Excel: separador coma, punto y coma o tabulador;
 * comillas dobles para celdas con separadores o saltos de línea; UTF-8 o Windows-1252.
 */

/** Decodifica el archivo: primero como UTF-8 y, si no es válido, como Windows-1252 (Excel en español). */
export const decodeText = (buffer: ArrayBuffer): string => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
};

/** Separador más probable según la primera línea. */
const detectDelimiter = (text: string): string => {
  const first = text.split(/\r?\n/, 1)[0] ?? '';
  const counts = [',', ';', '\t'].map((d) => ({ d, n: first.split(d).length }));
  return counts.sort((a, b) => b.n - a.n)[0].d;
};

/** Convierte el texto en filas de celdas. Ignora las filas vacías. */
export const parseCsv = (text: string): string[][] => {
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        cell += c;
      }
    } else if (c === '"' && cell === '') {
      quoted = true;
    } else if (c === delimiter) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += c;
    }
  }
  row.push(cell);
  rows.push(row);
  return rows.filter((r) => r.some((value) => value.trim() !== ''));
};

/** Texto de un CSV con BOM para que Excel lo abra con acentos. */
export const toCsv = (rows: (string | number)[][]): string =>
  '\uFEFF' +
  rows
    .map((r) => r.map((v) => (/[",\n;]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))).join(','))
    .join('\r\n');

/** Descarga un texto como archivo. */
export const downloadText = (name: string, text: string, type = 'text/csv;charset=utf-8'): void => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Nombre de columna normalizado: minúsculas, sin acentos ni signos. "Código de barras" → "codigodebarras". */
export const normalizeHeader = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/**
 * Número escrito por una persona: "$1,234.50", "12.5", "12,5". Vacío = null; texto = NaN.
 */
export const parseNumber = (value: string | undefined): number | null => {
  let text = (value ?? '').trim().replace(/[$\s]/g, '');
  if (!text) return null;
  if (text.includes(',') && text.includes('.')) text = text.replace(/,/g, '');
  else if (text.includes(',')) text = /,\d{1,2}$/.test(text) ? text.replace(',', '.') : text.replace(/,/g, '');
  const n = Number(text);
  return Number.isFinite(n) ? n : NaN;
};
