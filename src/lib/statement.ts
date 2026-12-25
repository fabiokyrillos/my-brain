/**
 * A card statement as the owner's tool writes it: one UTF-8 CSV per statement. The file is input from
 * outside, so every field is checked and nothing in it is trusted. Pure code, so `node --test` runs it as it
 * is (see statement.test.ts).
 */
import { SUBCATEGORY_LENGTH, type Subcategory } from "./subcategories.ts";

export const COLUMNS = [
  "occurred_on",
  "description",
  "amount",
  "installment_number",
  "installments",
  "category",
  "payment_method",
  "bank",
  "card_last4",
  "invoice_due_on",
  "statement_text",
  "action",
  "reason",
] as const;
/** What the owner's tool writes after them since phase 13, the same on every row; the files made before have only `COLUMNS`. */
export const INVOICE_COLUMNS = ["invoice_total", "invoice_closed_on"] as const;
/** And after those since phase 31: the name of a subcategory of the row's category, or nothing. */
export const SUBCATEGORY_COLUMN = "subcategory";
/** The three forms of the header. */
const FORMS: readonly (readonly string[])[] = [COLUMNS, [...COLUMNS, ...INVOICE_COLUMNS], [...COLUMNS, ...INVOICE_COLUMNS, SUBCATEGORY_COLUMN]];

export const MAX_BYTES = 300 * 1024;
export const MAX_ROWS = 500;
export const MAX_DESCRIPTION = 300;
export const MAX_STATEMENT_TEXT = 500;
export const MAX_BANK = 40;

export type StatementRow = {
  /** The file's line where the row starts (the header is line 1). */
  line: number;
  occurredOn: string;
  description: string;
  /** Cents, so nothing is computed on floating point. */
  cents: number;
  /** "123.45" as the file wrote it (negative for a credit). */
  amount: string;
  installmentNumber: number | null;
  installments: number | null;
  category: string;
  /** As the file wrote it; "" when it says none, or is of a form without the column. */
  subcategory: string;
  cardLast4: string | null;
  statementText: string;
  action: "import" | "skip";
  reason: string;
};

export type Statement = {
  bank: string;
  invoiceDueOn: string;
  /** "1234.56", what the invoice asks to be paid, and the last day of purchases in it; both null in a file of the first form. */
  invoiceTotal: string | null;
  invoiceClosedOn: string | null;
  rows: StatementRow[];
};

export type Kind = "purchase" | "earlier" | "credit" | "ignored";

export class StatementError extends Error {}

/** A real calendar date written `YYYY-MM-DD`. */
export function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** "123.45" or "-123.45" → cents; null for anything else. */
export function parseCents(value: string) {
  const m = /^(-)?(\d{1,9})\.(\d{2})$/.exec(value);
  if (!m) return null;
  const cents = Number(m[2]) * 100 + Number(m[3]);
  return m[1] ? -cents : cents;
}

/** Cents → "123.45", the form the database receives. */
export const centsToAmount = (cents: number) =>
  `${cents < 0 ? "-" : ""}${Math.floor(Math.abs(cents) / 100)}.${String(Math.abs(cents) % 100).padStart(2, "0")}`;

/** Splits CSV text into records (comma, double quotes, a quote doubled), with the line each starts on. */
export function parseCsv(text: string): { line: number; fields: string[] }[] {
  const records: { line: number; fields: string[] }[] = [];
  let fields: string[] = [];
  let field = "";
  let quoted = false;
  let line = 1;
  let start = 1;
  let i = 0;
  const end = () => {
    fields.push(field);
    records.push({ line: start, fields });
    fields = [];
    field = "";
  };
  while (i < text.length) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i += 2;
        continue;
      }
      if (c === '"') {
        quoted = false;
        i++;
        if (i < text.length && !",\r\n".includes(text[i])) throw new StatementError(`Linha ${start}: aspas fora do lugar.`);
        continue;
      }
      if (c === "\n") line++;
      field += c;
      i++;
      continue;
    }
    if (c === '"' && field === "") {
      quoted = true;
      i++;
    } else if (c === ",") {
      fields.push(field);
      field = "";
      i++;
    } else if (c === "\r" || c === "\n") {
      end();
      i += c === "\r" && text[i + 1] === "\n" ? 2 : 1;
      line++;
      start = line;
    } else {
      field += c;
      i++;
    }
  }
  if (quoted) throw new StatementError(`Linha ${start}: aspas abertas e não fechadas.`);
  if (field !== "" || fields.length > 0) end();
  // Blank lines (a trailing newline, for one) are not rows.
  return records.filter((r) => !(r.fields.length === 1 && r.fields[0].trim() === ""));
}

/** Whether a total and a closing day can be of an invoice that is due on `dueOn`: both, or neither. */
export function isInvoice(total: unknown, closedOn: unknown, dueOn: string) {
  if (total === null && closedOn === null) return true;
  if (typeof total !== "string" || typeof closedOn !== "string") return false;
  const cents = parseCents(total);
  return cents !== null && cents >= 0 && isIsoDate(closedOn) && closedOn <= dueOn;
}

/** How many rows, and what they add up to, made in cents. */
export const tally = (rows: { cents: number }[]) => ({ count: rows.length, amount: rows.reduce((s, r) => s + r.cents, 0) / 100 });

const int = (v: string) => (/^\d{1,3}$/.test(v) ? Number(v) : null);

/** Reads and checks a whole statement file; throws a StatementError naming the first problem and its line. */
export function parseStatement(text: string): Statement {
  if (new TextEncoder().encode(text).length > MAX_BYTES) throw new StatementError("O arquivo passa de 300 KB.");
  // A picture, a PDF or another table: nothing is said of the "lines" of what is no statement at all.
  const top = text.replace(/^\uFEFF/, "").trimStart().split(/[\r\n]/, 1)[0];
  if (top && !COLUMNS.some((c) => top.includes(c))) throw new StatementError("Este arquivo não parece a fatura do cartão. Escolha o arquivo .csv da fatura.");
  const records = parseCsv(text.replace(/^\uFEFF/, ""));
  if (records.length === 0) throw new StatementError("O arquivo está vazio.");

  const header = records[0].fields.map((h) => h.trim());
  const columns = FORMS.find((form) => header.length === form.length && form.every((c, i) => header[i] === c));
  if (!columns) {
    throw new StatementError("Linha 1: as colunas não são as da fatura do cartão. Escolha o arquivo .csv da fatura.");
  }
  const withInvoice = columns.length > COLUMNS.length;
  const body = records.slice(1);
  if (body.length === 0) throw new StatementError("O arquivo não tem linhas depois do cabeçalho.");
  if (body.length > MAX_ROWS) throw new StatementError(`O arquivo tem mais de ${MAX_ROWS} linhas.`);

  const first = { bank: "", due: "", total: "", closed: "" };
  const rows = body.map(({ line, fields }) => {
    const fail = (what: string): never => {
      throw new StatementError(`Linha ${line}: ${what}`);
    };
    if (fields.length !== columns.length) fail(`tem ${fields.length} colunas, e não ${columns.length}.`);
    const f = Object.fromEntries(columns.map((c, i) => [c, fields[i].trim()])) as Record<(typeof COLUMNS)[number] | (typeof INVOICE_COLUMNS)[number], string> & { subcategory?: string };

    if (!isIsoDate(f.occurred_on)) fail(`a data "${f.occurred_on}" não é uma data AAAA-MM-DD.`);
    if (!isIsoDate(f.invoice_due_on)) fail(`o vencimento "${f.invoice_due_on}" não é uma data AAAA-MM-DD.`);
    const cents = parseCents(f.amount);
    if (cents === null) fail(`o valor "${f.amount}" não é um número com ponto e dois decimais.`);

    if (!f.bank) fail("o banco está vazio.");
    if (f.bank.length > MAX_BANK) fail("o nome do banco é longo demais.");
    first.bank ||= f.bank;
    first.due ||= f.invoice_due_on;
    if (f.bank !== first.bank) fail(`o banco muda de "${first.bank}" para "${f.bank}".`);
    if (f.invoice_due_on !== first.due) fail(`o vencimento muda de ${first.due} para ${f.invoice_due_on}.`);

    if (withInvoice) {
      const total = parseCents(f.invoice_total);
      if (total === null) fail(`o total da fatura "${f.invoice_total}" não é um número com ponto e dois decimais.`);
      if (f.invoice_total.startsWith("-")) fail(`o total da fatura "${f.invoice_total}" é negativo.`);
      if (!isIsoDate(f.invoice_closed_on)) fail(`o fechamento "${f.invoice_closed_on}" não é uma data AAAA-MM-DD.`);
      if (f.invoice_closed_on > f.invoice_due_on) fail(`o fechamento ${f.invoice_closed_on} é depois do vencimento ${f.invoice_due_on}.`);
      first.total ||= f.invoice_total;
      first.closed ||= f.invoice_closed_on;
      if (f.invoice_total !== first.total) fail(`o total da fatura muda de ${first.total} para ${f.invoice_total}.`);
      if (f.invoice_closed_on !== first.closed) fail(`o fechamento muda de ${first.closed} para ${f.invoice_closed_on}.`);
    }

    if (Boolean(f.installment_number) !== Boolean(f.installments)) {
      fail("só um dos dois campos de parcela está preenchido.");
    }
    const number = f.installment_number ? int(f.installment_number) : null;
    const of = f.installments ? int(f.installments) : null;
    if (f.installments && (number === null || of === null || number < 1 || of > 48 || number > of)) {
      fail(`a parcela "${f.installment_number} de ${f.installments}" não é válida.`);
    }

    if (f.payment_method !== "credit_card") fail(`a forma de pagamento é "${f.payment_method}", e não cartão de crédito.`);
    if (f.card_last4 && !/^\d{4}$/.test(f.card_last4)) fail("o final do cartão não tem quatro dígitos.");
    if (f.action !== "import" && f.action !== "skip") fail(`não entendi se a linha é para importar ou ignorar ("${f.action}").`);
    if (f.description.length > MAX_DESCRIPTION) fail("a descrição é longa demais.");
    if (f.statement_text.length > MAX_STATEMENT_TEXT) fail("o texto da fatura é longo demais.");
    if (f.action === "import" && !f.description) fail("a descrição está vazia.");
    if ((f.subcategory ?? "").length > SUBCATEGORY_LENGTH) fail(`a subcategoria passa de ${SUBCATEGORY_LENGTH} letras.`);

    // A plan of one instalment is a single purchase.
    const single = of === 1;
    return {
      line,
      occurredOn: f.occurred_on,
      description: f.description,
      cents: cents as number,
      amount: f.amount,
      installmentNumber: single ? null : number,
      installments: single ? null : of,
      category: f.category.slice(0, 80),
      subcategory: f.subcategory ?? "",
      cardLast4: f.card_last4 || null,
      statementText: f.statement_text,
      action: f.action as StatementRow["action"],
      reason: f.reason.slice(0, 200),
    } satisfies StatementRow;
  });
  return { bank: first.bank, invoiceDueOn: first.due, invoiceTotal: first.total || null, invoiceClosedOn: first.closed || null, rows };
}

/**
 * Which of the four kinds a row is. The file's `action` is advice; these rules decide, so a wrong action cannot
 * import a credit or a later instalment.
 */
export function kindOf(row: StatementRow): Kind {
  if (row.cents < 0) return "credit";
  if (row.cents > 0 && (row.installmentNumber ?? 1) > 1) return "earlier";
  if (row.cents > 0 && row.action === "import") return "purchase";
  return "ignored";
}

/** The subcategory that a row goes with: one that its category has, by its id, or one still to be made, by its name; none when both are "". */
export type Given = { id: string; fresh: string };
export const NOTHING: Given = { id: "", fresh: "" };

/** What a name of the file is in a category: the one of that name, whatever its capitals, or a new one. */
export function givenBy(name: string, all: Subcategory[]): Given {
  if (!name) return NOTHING;
  const known = all.find((s) => s.name.toLowerCase() === name.toLowerCase());
  return known ? { id: known.id, fresh: "" } : { id: "", fresh: name };
}

/** What a person chose for a row, once its category is another, whose subcategories are `all`; with nothing chosen by hand, the name of the file is looked for again. */
export const afterCategory = (chosen: Given | undefined, all: Subcategory[]) => (chosen && !all.some((s) => s.id === chosen.id) ? NOTHING : chosen);

/** The last four digits of the cards in a statement: each once, in ascending order; a row may have none. */
export const cardsOf = (cards: (string | null)[]) => [...new Set(cards.filter((c) => c !== null))].sort();

const listed = (cards: string[]) => new Intl.ListFormat("pt-BR").format(cards);

/** The cards of a statement in words: "final …" for one, "finais …, … e …" for several, "" for none. */
export const finals = (cards: string[]) => (cards.length === 0 ? "" : `${cards.length === 1 ? "final" : "finais"} ${listed(cards)}`);

/**
 * What the imports already made of a statement's bank and due date say of it. `same`: the first of them that is this
 * statement, because the two share a card, or because one of them has no card to tell them apart. Without one, `others`
 * are statements of other cards. Null when there is no import at all.
 */
export function earlierImport<T extends { cards: string[] }>(cards: string[], imports: T[]): { same: T | null; others: T[] } | null {
  if (imports.length === 0) return null;
  const same = imports.find((i) => i.cards.length === 0 || cards.length === 0 || i.cards.some((c) => cards.includes(c)));
  return same ? { same, others: [] } : { same: null, others: imports };
}

/** The sentence for a statement of cards that none of the imports of its bank and due date has. `others`: the cards of each. */
export function otherInvoice(bank: string, others: string[][], cards: string[]) {
  const theirs = cardsOf(others.flat());
  const imported = others.length === 1 ? `Outra fatura do ${bank} com este vencimento já foi importada` : `Outras ${others.length} faturas do ${bank} com este vencimento já foram importadas`;
  return `${imported}, ${theirs.length === 1 ? "do cartão" : "dos cartões"} de final ${listed(theirs)}. Esta é ${cards.length === 1 ? "do" : "dos"} ${finals(cards)}.`;
}

/** The `YYYY-MM` month `n` months after the month of a `YYYY-MM-DD` date. */
export function monthAfter(date: string, n: number) {
  const [y, m] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}
