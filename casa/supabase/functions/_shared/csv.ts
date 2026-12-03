export type DateFormatPreference = 'DD/MM' | 'MM/DD';

export interface DateParseResult {
  iso: string | null;
  /** true when the raw value could plausibly be read as either DD/MM or MM/DD */
  ambiguous: boolean;
}

// Built via fromCharCode instead of literal \u escapes to avoid any risk of
// mangled encoding when this file is edited across tools/platforms.
const BOM = String.fromCharCode(0xfeff);
const NBSP = String.fromCharCode(0xa0);
const COMBINING_DIACRITICS = new RegExp(
  '[' + String.fromCharCode(0x0300) + '-' + String.fromCharCode(0x036f) + ']',
  'g'
);

function stripBOM(s: string): string {
  return s.split(BOM).join('');
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day >= 1 && day <= daysInMonth;
}

/**
 * Parses a date cell from an imported CSV.
 *
 * Unambiguous cases (ISO, or one component > 12) are resolved deterministically.
 * When both day and month candidates are <= 12, the value is genuinely ambiguous
 * ("07/05" could be 7-May or 5-Jul) - `preference` decides the reading and the
 * result is flagged `ambiguous: true` so callers can surface it to the user
 * instead of silently guessing.
 */
export function parseDate(dateStr: string, preference: DateFormatPreference = 'DD/MM'): DateParseResult {
  if (!dateStr) return { iso: null, ambiguous: false };
  const cleaned = stripBOM(dateStr).trim();

  const isoMatch = cleaned.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, y, mo, d] = isoMatch;
    if (!isValidCalendarDate(Number(y), Number(mo), Number(d))) return { iso: null, ambiguous: false };
    return { iso: cleaned, ambiguous: false };
  }

  const m = cleaned.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!m) return { iso: null, ambiguous: false };

  const a = parseInt(m[1], 10);
  const b = parseInt(m[2], 10);
  const year = m[3].length === 2 ? `20${m[3]}` : m[3];
  const yearNum = Number(year);

  let day: number;
  let month: number;
  let ambiguous = false;

  if (a > 12 && b > 12) {
    return { iso: null, ambiguous: false };
  } else if (a > 12) {
    day = a; month = b;
  } else if (b > 12) {
    day = b; month = a;
  } else {
    ambiguous = a !== b;
    if (preference === 'MM/DD') { day = b; month = a; } else { day = a; month = b; }
  }

  if (!isValidCalendarDate(yearNum, month, day)) return { iso: null, ambiguous: false };
  return { iso: `${year}-${pad(month)}-${pad(day)}`, ambiguous };
}

export function parseAmount(amountStr: string): number {
  if (!amountStr) return NaN;
  let s = amountStr.split(NBSP).join(' ').trim();
  if (/-$/.test(s)) s = `-${s.slice(0, -1)}`;
  s = s.replace(/[^\d.,-]/g, '');
  if (s.includes('.') && s.includes(',')) { s = s.replace(/\./g, '').replace(',', '.'); }
  else if (s.includes(',')) { s = s.replace(',', '.'); }
  return parseFloat(s);
}

export function parseCSV(csvText: string): string[][] {
  const lines = csvText.split('\n');
  return lines.map(line => {
    const values: string[] = [];
    let currentValue = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') { inQuotes = !inQuotes; }
      else if (char === ',' && !inQuotes) { values.push(currentValue.trim()); currentValue = ''; }
      else { currentValue += char; }
    }
    values.push(currentValue.trim());
    return values;
  }).filter(row => row.some(cell => cell.length > 0));
}

export function normalizeHeader(h: string): string {
  return stripBOM(h).trim().toLowerCase()
    .normalize('NFD').replace(COMBINING_DIACRITICS, '');
}

export type DetectedType = 'income' | 'expense' | 'unknown';

export function detectType(header: string[]): DetectedType {
  const normalized = header.map(normalizeHeader);
  const joined = normalized.join(' ');

  if (joined.includes('origem') || (joined.includes('tipo') && joined.includes('data'))) return 'expense';
  if (joined.includes('data da transacao') || joined.includes('origem da saida')) return 'expense';

  if (joined.includes('fornecedor') || joined.includes('prestador') || joined.includes('conta')) return 'income';
  if (joined.includes('data de recebimento')) return 'income';

  return 'unknown';
}

export interface ColumnMap {
  data: number;
  valor: number;
  descricao?: number;
  categoria?: number;
  origem?: number;
  tipo?: number;
  conta?: number;
  fornecedor?: number;
}

export function buildColumnMap(header: string[]): ColumnMap | null {
  const normalized = header.map(normalizeHeader);
  const map: Partial<ColumnMap> = {};

  for (let i = 0; i < normalized.length; i++) {
    const col = normalized[i];
    if (col.includes('data')) map.data = i;
    else if (col.includes('descri') || col === 'descricao') map.descricao = i;
    else if (col.includes('categori')) map.categoria = i;
    else if (col.includes('valor') || col === 'amount') map.valor = i;
    else if (col.includes('origem')) map.origem = i;
    else if (col.includes('tipo')) map.tipo = i;
    else if (col.includes('conta') || col === 'account') map.conta = i;
    else if (col.includes('fornecedor') || col.includes('prestador') || col === 'provider') map.fornecedor = i;
  }

  if (map.data === undefined || map.valor === undefined) return null;
  return map as ColumnMap;
}
