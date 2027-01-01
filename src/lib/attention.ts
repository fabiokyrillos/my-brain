import type { SupabaseClient } from "@supabase/supabase-js";
import { type Account, missingWords } from "./account.ts";
import { listOf, monthName, namedMonth, uncut } from "./finance.ts";
import { COMMITMENTS, address, monthHref } from "./money-views.ts";
import { MONTHLY, priceWords } from "./recurring.ts";
import { counted } from "./text.ts";

// "Pede atenção": what asks for something in a month. What asks, and every figure of it, is what `finance_attention` gives;
// here it is only put in words, one row for each thing, with where it is solved.

/** What a thing is; each comes once at most, and always in this order. */
export type AttentionItem =
  | { kind: "statement_missing"; count: number; banks: string[] }
  | { kind: "limit_over"; count: number; rows: { category_id: string; category: string; monthly_limit: number; over_by: number }[] }
  | { kind: "recurring_not_launched"; count: number; total: number; rows: { id: string; name: string; average: number; expected_day: number }[] }
  | { kind: "recurring_up"; count: number; rows: { id: string; name: string; before_amount: number; amount: number; difference: number }[] }
  | { kind: "card_stale"; count: number; rows: { bank: string; last_due_on: string; items: number }[] }
  | { kind: "tidy"; count: number };

/** The answer of `finance_attention`; the comment of its migration says what each is. `month`: its first day. */
export type Attention = { month: string; state: Account["state"]; count: number; items: AttentionItem[] };

/** `finance_attention`, of a `YYYY-MM` month. */
export async function readAttention(db: SupabaseClient, month: string): Promise<Attention> {
  const { data, error } = await db.rpc("finance_attention", { p_month: `${month}-01` });
  if (error) throw new Error(`finance_attention failed: ${error.message}`);
  return data as Attention;
}

/** One sentence, `said`, and `short`, the same with no amount, which "Resumo" shows; what stands under it, where it is solved, and `launch`, the form of what was not launched. */
export type AttentionRow = { key: string; kind: AttentionItem["kind"]; said: string; short: string; under?: string; href: string; launch?: string };

const IMPORT = "/financas/importar";
const MONTHLY_HREF = `${COMMITMENTS}#${MONTHLY}`;

/** The rows of one thing. `missing`: what `account_month` says of the banks, which knows how many statements each has. */
function rowsOf(item: AttentionItem, month: string, missing: Account["missing"]): AttentionRow[] {
  const { kind } = item;
  switch (kind) {
    case "statement_missing": {
      const said = missingWords(item.banks.map((bank) => missing.find((m) => m.bank === bank) ?? { bank, have: 0, usual: 1 }));
      return said ? [{ key: kind, kind, said, short: `Falta fatura: ${listOf(item.banks)}`, href: IMPORT }] : [];
    }
    case "limit_over":
      return item.rows.map((r) => ({
        key: `${kind} ${r.category_id}`,
        kind,
        said: `${r.category} passou ${uncut(r.over_by)} do teto`,
        short: `${r.category} passou do teto`,
        href: monthHref(month.slice(0, 7), { tipo: "expense", categoria: r.category_id }),
      }));
    case "recurring_not_launched":
      return item.rows.map((r) => ({
        key: `${kind} ${r.id}`,
        kind,
        said: `Falta lançar ${r.name} em ${monthName(month)}`,
        short: `Falta lançar ${r.name}`,
        under: `costuma ser dia ${r.expected_day}, cerca de ${uncut(r.average)}`,
        href: MONTHLY_HREF,
        launch: address("/financas/novo", { custo: r.id }),
      }));
    case "recurring_up":
      // It is of this item because its price changed in the month.
      return item.rows.map((r) => ({ key: `${kind} ${r.id}`, kind, said: `${r.name} ${priceWords({ ...r, changed_on: month, went: "up" })}`, short: `${r.name} ficou mais caro`, href: MONTHLY_HREF }));
    case "card_stale":
      return item.rows.map((r) => ({
        key: `${kind} ${r.bank}`,
        kind,
        said: `O cartão ${r.bank} está sem fatura desde ${namedMonth(r.last_due_on.slice(0, 7), month)}. As compras dele saíram da previsão.`,
        short: `O cartão ${r.bank} está sem fatura`,
        href: IMPORT,
      }));
    case "tidy": {
      const said = `${counted(item.count, "coisa", "coisas")} para arrumar nos lançamentos`;
      return [{ key: kind, kind, said, short: said, href: "/mais/arrumar" }];
    }
    default:
      // A kind that a later version of the function gives, and this one does not know.
      return [];
  }
}

/** What to put in order in the transactions is there every day: it does not count, and alone it says nothing. */
const asks = (row: AttentionRow) => row.kind !== "tidy";

/** The rows of the card, in the order of the function; none when nothing asks for attention. */
export function attentionRows(a: Attention, missing: Account["missing"] = []): AttentionRow[] {
  const rows = a.items.flatMap((item) => rowsOf(item, a.month, missing));
  return rows.some(asks) ? rows : [];
}

/** Where an address leads to "Pede atenção", in "Resumo". */
export const ATTENTION_ID = "pede-atencao";

/** How many the head of the card says. */
export const attentionCount = (rows: AttentionRow[]) => rows.filter(asks).length;

/** The same sentences, as the assistant is given them. */
export const attentionSaid = (rows: AttentionRow[]) => rows.map((r) => [r.said, r.under].filter(Boolean).join(": "));
