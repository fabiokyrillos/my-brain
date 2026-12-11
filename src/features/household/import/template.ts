/**
 * Casa's import template, read into lines (task 1.1, ADR-209).
 *
 * The owner fills this template himself from his card invoices and his pix and
 * cash payments, as he did for Casa's own import screen (owner, 2026-12-11):
 *
 *   expenses  Data, Descrição, Categoria, Origem, Valor, Tipo
 *   incomes   Data, Conta, Fornecedor, Descrição, Categoria, Valor
 *
 * The kind of file and the columns are recognised as Casa's reader recognises
 * them (`casa/supabase/functions/_shared/csv.ts`), so a file that worked there
 * works here. What changes: the order of day and month is decided once for the
 * whole file, every row is checked against the same bounds the database checks
 * (`casa.brain_import_check_line`), and a row that fails says why instead of
 * being skipped in silence.
 *
 * A cell is text and nothing else. Control and direction-override characters
 * are removed, whitespace is collapsed, and lengths are bounded; no cell is
 * ever read as an instruction, a formula or a pattern.
 */

export const MAX_IMPORT_LINES = 5000;

/**
 * The largest file accepted. A Server Action's body is limited to 1 MB by
 * default; this leaves room for the form around the file. Casa's template
 * spends about 60 bytes a line, so 5000 lines fit well inside it.
 */
export const MAX_IMPORT_BYTES = 900_000;

export type ImportFileKind = "expense" | "income";

export type ImportLine = {
  /** The row's number in the file, the header being row 1: what a spreadsheet shows. */
  readonly i: number;
  readonly date: string;
  readonly description: string;
  readonly amount: number;
  /** The file's own category, or null when the cell is empty. */
  readonly category: string | null;
  /** Expenses only: Casa's `type`. */
  readonly type: "Despesa" | "Aporte" | null;
  /** Expenses only: the account the money left. */
  readonly origin: string | null;
  /** Incomes only. */
  readonly account: string | null;
  readonly provider: string | null;
};

export type RejectReason = "date" | "date_range" | "amount" | "not_positive" | "description" | "type" | "too_long";

export type RejectedLine = { readonly row: number; readonly reason: RejectReason };

export type TemplateResult =
  | { readonly ok: true; readonly kind: ImportFileKind; readonly lines: ImportLine[]; readonly rejected: RejectedLine[] }
  | { readonly ok: false; readonly reason: "empty" | "header" | "too_many_lines" };

const DESCRIPTION_MAX = 200;
const CATEGORY_MAX = 120;
const ORIGIN_MAX = 60;
const ACCOUNT_MAX = 120;
const AMOUNT_MAX = 1_000_000;
/** Two years either side of today: instalments are entered ahead, invoices late. */
const DAYS_EITHER_SIDE = 731;

// C0 and C1 controls, and the bidirectional overrides and isolates a hostile
// cell could use to make text read differently from what it is.
const UNSAFE_CHARACTERS = /[\u0000-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/g;

/** A cell as text: unsafe characters out, whitespace collapsed, trimmed. */
export function cleanCell(value: string | undefined): string {
  return (value ?? "").replace(UNSAFE_CHARACTERS, "").replace(/\s+/g, " ").trim();
}

function normalizeHeader(value: string): string {
  return cleanCell(value).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

type ColumnMap = {
  data?: number;
  valor?: number;
  descricao?: number;
  categoria?: number;
  origem?: number;
  tipo?: number;
  conta?: number;
  fornecedor?: number;
};

/** Casa's `detectType`, unchanged in meaning. */
function detectKind(header: readonly string[]): ImportFileKind | null {
  const joined = header.map(normalizeHeader).join(" ");
  if (joined.includes("origem") || (joined.includes("tipo") && joined.includes("data"))) return "expense";
  if (joined.includes("data da transacao") || joined.includes("origem da saida")) return "expense";
  if (joined.includes("fornecedor") || joined.includes("prestador") || joined.includes("conta")) return "income";
  if (joined.includes("data de recebimento")) return "income";
  return null;
}

/** Casa's `buildColumnMap`, unchanged in meaning. */
function mapColumns(header: readonly string[]): ColumnMap | null {
  const map: ColumnMap = {};
  header.map(normalizeHeader).forEach((column, index) => {
    if (column.includes("data")) map.data = index;
    else if (column.includes("descri")) map.descricao = index;
    else if (column.includes("categori")) map.categoria = index;
    else if (column.includes("valor") || column === "amount") map.valor = index;
    else if (column.includes("origem")) map.origem = index;
    else if (column.includes("tipo")) map.tipo = index;
    else if (column.includes("conta") || column === "account") map.conta = index;
    else if (column.includes("fornecedor") || column.includes("prestador") || column === "provider") map.fornecedor = index;
  });
  return map.data === undefined || map.valor === undefined ? null : map;
}

/**
 * An amount as a pt-BR or an en spreadsheet writes it, in reais, rounded to
 * cents from the text itself (never through a float), or null.
 *
 * "12,50", "1.234,56", "1,234.56", "R$ 1.234,56", "1.234.567", "10.5"; a
 * leading or trailing minus, or parentheses, make it negative. A lone
 * separator is the decimal one, as Casa's reader read it.
 */
export function parseImportAmount(raw: string): number | null {
  let text = cleanCell(raw).replace(/^R\$\s*/i, "").replace(/\s/g, "");
  let negative = false;
  if (/^\(.*\)$/.test(text)) {
    negative = true;
    text = text.slice(1, -1);
  }
  if (text.startsWith("-")) {
    negative = !negative;
    text = text.slice(1);
  } else if (text.endsWith("-")) {
    negative = !negative;
    text = text.slice(0, -1);
  }

  let whole: string;
  let fraction = "";
  if (/^\d+$/.test(text)) {
    whole = text;
  } else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(text) || /^\d+,\d+$/.test(text)) {
    [whole, fraction] = [text.slice(0, text.lastIndexOf(",")).replace(/\./g, ""), text.slice(text.lastIndexOf(",") + 1)];
  } else if (/^\d{1,3}(,\d{3})+\.\d+$/.test(text) || /^\d+\.\d+$/.test(text)) {
    [whole, fraction] = [text.slice(0, text.lastIndexOf(".")).replace(/,/g, ""), text.slice(text.lastIndexOf(".") + 1)];
  } else if (/^\d{1,3}(\.\d{3}){2,}$/.test(text)) {
    whole = text.replace(/\./g, "");
  } else if (/^\d{1,3}(,\d{3}){2,}$/.test(text)) {
    whole = text.replace(/,/g, "");
  } else {
    return null;
  }

  // Cents from the digits: the third decimal rounds half up.
  const padded = `${fraction}000`;
  let cents = Number(whole) * 100 + Number(padded.slice(0, 2));
  if (Number(padded[2]) >= 5) cents += 1;
  if (!Number.isSafeInteger(cents)) return null;
  const value = cents / 100;
  return negative && value !== 0 ? -value : value;
}

type RawDate = { readonly a: number; readonly b: number; readonly year: number } | { readonly iso: string };

function readRawDate(cell: string): RawDate | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cell);
  if (iso) return { iso: cell };
  const parts = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(cell);
  if (!parts) return null;
  const year = parts[3]!.length === 2 ? 2000 + Number(parts[3]) : Number(parts[3]);
  return { a: Number(parts[1]), b: Number(parts[2]), year };
}

function isoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1) return null;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > last) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function resolveDate(raw: RawDate, order: "dmy" | "mdy"): string | null {
  if ("iso" in raw) {
    const [y, m, d] = raw.iso.split("-").map(Number) as [number, number, number];
    return isoDate(y, m, d);
  }
  return order === "dmy" ? isoDate(raw.year, raw.b, raw.a) : isoDate(raw.year, raw.a, raw.b);
}

function dayNumber(iso: string): number {
  return Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000;
}

/**
 * Day before month, as a Brazilian spreadsheet writes dates, unless some row
 * can only be month before day and none can only be day before month. One
 * order for the whole file: Casa's reader decided row by row and asked the
 * owner about every ambiguous one.
 */
function dateOrder(cells: readonly string[]): "dmy" | "mdy" {
  let dmy = false;
  let mdy = false;
  for (const cell of cells) {
    const raw = readRawDate(cell);
    if (!raw || "iso" in raw) continue;
    if (raw.a > 12 && raw.b <= 12) dmy = true;
    if (raw.b > 12 && raw.a <= 12) mdy = true;
  }
  return mdy && !dmy ? "mdy" : "dmy";
}

function optional(row: readonly string[], index: number | undefined): string | null {
  if (index === undefined) return null;
  const value = cleanCell(row[index]);
  return value.length > 0 ? value : null;
}

/** Casa's template, read into lines, each checked as the database will check it. */
export function readCasaTemplate(rows: readonly (readonly string[])[], today: string): TemplateResult {
  const [header, ...body] = rows;
  if (!header || body.length === 0) return { ok: false, reason: "empty" };
  const kind = detectKind(header);
  const columns = mapColumns(header);
  if (!kind || !columns) return { ok: false, reason: "header" };
  if (body.length > MAX_IMPORT_LINES) return { ok: false, reason: "too_many_lines" };

  const order = dateOrder(body.map((row) => cleanCell(row[columns.data!])));
  const todayNumber = dayNumber(today);
  const lines: ImportLine[] = [];
  const rejected: RejectedLine[] = [];

  body.forEach((row, index) => {
    const i = index + 2;
    const reject = (reason: RejectReason) => rejected.push({ row: i, reason });

    const raw = readRawDate(cleanCell(row[columns.data!]));
    const date = raw ? resolveDate(raw, order) : null;
    if (!date) return reject("date");
    if (Math.abs(dayNumber(date) - todayNumber) > DAYS_EITHER_SIDE) return reject("date_range");

    const amount = parseImportAmount(row[columns.valor!] ?? "");
    if (amount === null || Math.abs(amount) > AMOUNT_MAX) return reject("amount");
    if (amount <= 0) return reject("not_positive");

    const description = optional(row, columns.descricao);
    if (!description || description.length > DESCRIPTION_MAX) return reject("description");

    const category = optional(row, columns.categoria);
    if (category && category.length > CATEGORY_MAX) return reject("too_long");

    if (kind === "expense") {
      const typeCell = optional(row, columns.tipo);
      const folded = typeCell?.toLowerCase();
      const type = !folded || folded === "despesa" ? "Despesa" : folded === "aporte" ? "Aporte" : null;
      if (!type) return reject("type");
      const origin = optional(row, columns.origem);
      if (origin && origin.length > ORIGIN_MAX) return reject("too_long");
      lines.push({ i, date, description, amount, category, type, origin, account: null, provider: null });
    } else {
      const account = optional(row, columns.conta);
      const provider = optional(row, columns.fornecedor);
      if ((account && account.length > ACCOUNT_MAX) || (provider && provider.length > ACCOUNT_MAX)) return reject("too_long");
      lines.push({ i, date, description, amount, category, type: null, origin: null, account, provider });
    }
  });

  return { ok: true, kind, lines, rejected };
}
