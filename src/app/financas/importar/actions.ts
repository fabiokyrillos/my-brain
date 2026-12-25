"use server";

import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";
import { formatDateTime } from "@/lib/time";
import { matchCategory, readCategories, readImported } from "@/lib/finance";
import {
  MAX_BANK,
  MAX_BYTES,
  MAX_DESCRIPTION,
  MAX_ROWS,
  MAX_STATEMENT_TEXT,
  StatementError,
  cardsOf,
  centsToAmount,
  earlierImport,
  isInvoice,
  isIsoDate,
  kindOf,
  parseCents,
  parseStatement,
  type StatementRow,
} from "@/lib/statement";
import { SUBCATEGORY_LENGTH } from "@/lib/subcategories";

/** One row of the preview, as the browser shows it. Everything in it came from the file and is shown as text. */
export type PreviewRow = {
  line: number;
  occurredOn: string;
  description: string;
  /** "123.45" */
  amount: string;
  cents: number;
  /** The file's category, and the matching category's id (null when none matched). */
  category: string;
  categoryId: string | null;
  /** The file's subcategory; "" for none. */
  subcategory: string;
  installmentNumber: number | null;
  installments: number | null;
  cardLast4: string | null;
  statementText: string;
  reason: string;
  credit: boolean;
  match: { on: string; description: string; amount: number } | null;
};

export type Preview = {
  /** When the preview was made: a new one starts from its own defaults. */
  issued: string;
  fileName: string;
  bank: string;
  invoiceDueOn: string;
  /** "1234.56" and the closing day; both null when the file is of the form without them. */
  invoiceTotal: string | null;
  invoiceClosedOn: string | null;
  rowCount: number;
  /** The last four digits of the cards in the file, in ascending order. */
  cards: string[];
  /** When this same statement was imported before, when that was. */
  importedBefore: string | null;
  /** The cards of each import of this bank and due date, when they are all of other cards. */
  others: string[][];
  toLaunch: PreviewRow[];
  duplicates: PreviewRow[];
  earlierFound: PreviewRow[];
  earlierMissing: PreviewRow[];
  ignored: PreviewRow[];
};

export type PreviewState = { error: string | null; preview: Preview | null };

type Check = {
  row_no: number;
  status: "new" | "duplicate" | "installment_found" | "installment_missing";
  match_id: string | null;
  match_on: string | null;
  match_description: string | null;
  match_amount: number | null;
};

/** Step 1: reads and checks the file, asks the database what it already holds, and writes nothing. */
export async function previewStatement(_prev: PreviewState, formData: FormData): Promise<PreviewState> {
  const { supabase: db, timezone } = await requireSession();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Escolha um arquivo .csv.", preview: null };
  if (file.size > MAX_BYTES) return { error: "O arquivo passa de 300 KB.", preview: null };

  let statement;
  try {
    statement = parseStatement(await file.text());
  } catch (error) {
    if (error instanceof StatementError) return { error: `Arquivo recusado. ${error.message}`, preview: null };
    throw error;
  }

  const unread = { error: "Não consegui comparar o arquivo com os lançamentos. Tente de novo.", preview: null };
  const read = await readCategories(db).catch(() => null);
  if (!read) return unread;
  const categories = read.filter((c) => c.kind === "expense");
  const kinds = statement.rows.map((r) => ({ row: r, kind: kindOf(r) }));
  const checked = kinds.filter((k) => k.kind === "purchase" || k.kind === "earlier").map((k) => k.row);

  const [check, before] = await Promise.all([
    checked.length
      ? db.rpc("statement_import_check", {
          p_rows: checked.map((r) => ({
            row_no: r.line,
            occurred_on: r.occurredOn,
            amount: centsToAmount(r.cents),
            installment_number: r.installmentNumber,
          })),
        })
      : Promise.resolve({ data: [], error: null }),
    db
      .from("statement_imports")
      .select("id, created_at")
      .eq("bank", statement.bank)
      .eq("invoice_due_on", statement.invoiceDueOn)
      .order("created_at", { ascending: false }),
  ]);
  const imported = await Promise.all((before.data ?? []).map(async (i) => ({ at: i.created_at as string, cards: (await readImported(db, i.id))?.cards })));
  if (check.error || before.error || imported.some((i) => !i.cards)) return unread;
  const cards = cardsOf(statement.rows.map((r) => r.cardLast4));
  const earlier = earlierImport(cards, imported.map((i) => ({ at: i.at, cards: i.cards ?? [] })));
  const status = new Map(((check.data ?? []) as Check[]).map((c) => [c.row_no, c]));

  const row = (r: StatementRow): PreviewRow => {
    const c = status.get(r.line);
    return {
      line: r.line,
      occurredOn: r.occurredOn,
      description: r.description,
      amount: centsToAmount(r.cents),
      cents: r.cents,
      category: r.category,
      categoryId: r.category ? (matchCategory(categories, r.category, "expense")?.id ?? null) : null,
      subcategory: r.subcategory,
      installmentNumber: r.installmentNumber,
      installments: r.installments,
      cardLast4: r.cardLast4,
      statementText: r.statementText,
      reason: r.reason,
      credit: r.cents < 0,
      match:
        c?.match_id && c.match_on
          ? { on: c.match_on, description: c.match_description ?? "", amount: Number(c.match_amount) }
          : null,
    };
  };
  const of = (test: (k: (typeof kinds)[number]) => boolean) => kinds.filter(test).map((k) => row(k.row));
  const is = (line: number, s: Check["status"]) => status.get(line)?.status === s;

  return {
    error: null,
    preview: {
      issued: new Date().toISOString(),
      fileName: file.name.slice(0, 200),
      bank: statement.bank,
      invoiceDueOn: statement.invoiceDueOn,
      invoiceTotal: statement.invoiceTotal,
      invoiceClosedOn: statement.invoiceClosedOn,
      rowCount: statement.rows.length,
      cards,
      importedBefore: earlier?.same ? formatDateTime(earlier.same.at, timezone) : null,
      others: earlier?.others.map((i) => i.cards) ?? [],
      toLaunch: of((k) => k.kind === "purchase" && is(k.row.line, "new")),
      duplicates: of((k) => k.kind === "purchase" && is(k.row.line, "duplicate")),
      earlierFound: of((k) => k.kind === "earlier" && is(k.row.line, "installment_found")),
      earlierMissing: of((k) => k.kind === "earlier" && is(k.row.line, "installment_missing")),
      ignored: of((k) => k.kind === "credit" || k.kind === "ignored"),
    },
  };
}

/** A row for the database. */
type Row = {
  occurred_on: string;
  description: string;
  amount: string;
  category_id: string;
  /** One of the category. */
  subcategory_id: string | null;
  installments: number | null;
  card_last4: string | null;
  statement_text: string | null;
};
/** The same as the browser sends it: a subcategory still to be made comes by its name. */
export type ApplyRow = Row & { new_subcategory: string | null };
export type ApplyInput = { bank: string; invoiceDueOn: string; invoiceTotal: string | null; invoiceClosedOn: string | null; fileName: string; rows: ApplyRow[] };
export type ApplyResult = { error: string } | { /** Null when it was imported and could not be counted. */ count: number | null; month: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (v: unknown, max: number) => (typeof v === "string" && v.trim().length <= max ? v.trim() : null);

/** Step 2: the ticked rows come back from the browser and are checked again, field by field, before the import. */
export async function applyStatement(input: ApplyInput): Promise<ApplyResult> {
  const { supabase: db } = await requireSession();
  const refused = { error: "Os dados da prévia não conferem. Escolha o arquivo de novo." };

  const bank = text(input?.bank, MAX_BANK);
  const fileName = text(input?.fileName, 200) ?? "";
  if (!bank || !isIsoDate(String(input?.invoiceDueOn)) || !Array.isArray(input?.rows)) return refused;
  if (!isInvoice(input.invoiceTotal, input.invoiceClosedOn, input.invoiceDueOn)) return refused;
  if (input.rows.length === 0) return { error: "Nenhuma linha marcada." };
  if (input.rows.length > MAX_ROWS) return refused;

  const categories = await readCategories(db).catch(() => null);
  if (!categories) return { error: "Não consegui ler as categorias, e nada foi salvo. Tente de novo." };
  const expense = new Map(categories.filter((c) => c.kind === "expense").map((c) => [c.id, c.subcategories]));
  const rows: (Row & { fresh: string })[] = [];
  for (const r of input.rows) {
    const description = text(r?.description, MAX_DESCRIPTION);
    const statementText = r?.statement_text == null ? "" : text(r.statement_text, MAX_STATEMENT_TEXT);
    const cents = typeof r?.amount === "string" ? parseCents(r.amount) : null;
    const installments = r?.installments == null ? null : r.installments;
    const subcategory = r?.subcategory_id == null ? null : r.subcategory_id;
    const fresh = r?.new_subcategory == null ? "" : text(r.new_subcategory, SUBCATEGORY_LENGTH);
    const card = r?.card_last4 == null || r.card_last4 === "" ? null : r.card_last4;
    if (
      !isIsoDate(String(r?.occurred_on)) ||
      !description ||
      statementText === null ||
      cents === null ||
      cents <= 0 ||
      typeof r.category_id !== "string" ||
      !UUID.test(r.category_id) ||
      !expense.has(r.category_id) ||
      (subcategory !== null && !expense.get(r.category_id)?.some((s) => s.id === subcategory)) ||
      fresh === null ||
      (subcategory !== null && fresh !== "") ||
      (installments !== null && !(Number.isInteger(installments) && installments >= 2 && installments <= 48)) ||
      (card !== null && !/^\d{4}$/.test(String(card)))
    ) {
      return refused;
    }
    rows.push({
      occurred_on: r.occurred_on,
      description,
      amount: centsToAmount(cents),
      category_id: r.category_id,
      subcategory_id: subcategory,
      fresh,
      installments,
      card_last4: card,
      statement_text: statementText || null,
    });
  }

  // Every row is right: now the subcategories that the file brought are made, each once, whatever its capitals.
  const made = new Map<string, string>();
  for (const r of rows) {
    const key = `${r.category_id} ${r.fresh.toLowerCase()}`;
    if (!r.fresh || made.has(key)) continue;
    const { data, error } = await db.rpc("subcategory_add", { p_category: r.category_id, p_name: r.fresh });
    if (error || typeof data !== "string") {
      console.error("subcategory_add failed", error?.code);
      refresh();
      return { error: "Não consegui criar as subcategorias novas, e nenhum lançamento foi gravado. Tente de novo." };
    }
    made.set(key, data);
  }

  const { data: id, error } = await db.rpc("statement_import_apply", {
    p_bank: bank,
    p_invoice_due_on: input.invoiceDueOn,
    p_file_name: fileName,
    p_rows: rows.map(({ fresh, ...r }): Row => (fresh ? { ...r, subcategory_id: made.get(`${r.category_id} ${fresh.toLowerCase()}`) ?? null } : r)),
    p_invoice_total: input.invoiceTotal,
    p_invoice_closed_on: input.invoiceClosedOn,
  });
  if (error || typeof id !== "string") {
    console.error("statement_import_apply failed", error?.message);
    // What was made for it is there: the page has it from now on.
    if (made.size > 0) refresh();
    return { error: `A importação falhou e ${made.size > 0 ? "nenhum lançamento foi gravado" : "nada foi salvo"}. Tente de novo.` };
  }
  const { count, error: uncounted } = await db.from("transactions").select("id", { count: "exact", head: true }).eq("import_id", id);
  refresh();
  const latest = rows.map((r) => r.occurred_on).sort().at(-1) as string;
  return { count: uncounted ? null : (count ?? 0), month: latest.slice(0, 7) };
}

/** "Desfazer importação": deleting the import deletes its transactions and plans (on delete cascade). */
export async function undoImport(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("statement_imports").delete().eq("id", String(formData.get("id") ?? ""));
  refresh();
  return error ? "Não consegui desfazer a importação. Tente de novo." : null;
}
