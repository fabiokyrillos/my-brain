import { launched, thousands } from "./bulk.ts";
import { uncut, methodLabel } from "./finance.ts";
import { longDay } from "./time.ts";
import type { MoneyKind } from "./vocab.ts";

// "Para arrumar": what in the transactions asks to be put in order, as `finance_tidy` gives it, in words; and what each
// choice sends to the change of many transactions (`src/app/financas/many-actions.ts`), which is all that changes one.

/** The page. */
export const TIDY = "/mais/arrumar";

export const PARTS = {
  spelling: "Escritas de mais de um jeito",
  category: "Em mais de uma categoria",
  duplicate: "Podem estar repetidos",
  payer: "Recebimentos sem quem pagou",
  subcategory: "Sem subcategoria",
} as const;
export type Part = keyof typeof PARTS;
export const PART_KEYS = Object.keys(PARTS) as Part[];

type Of<P extends Part, More> = { part: P; key: string | null; kind: MoneyKind; label: string; items: number; ids: string[] } & More;
type Way = { description: string; items: number; ids: string[] };
type InCategory = { category_id: string; category: string; items: number; ids: string[] };
type Twin = { id: string; description: string; category: string; payment_method: string | null };
/** A row of `finance_tidy`. `key`: what is written down when a member says that it is right as it is; a spelling has none. */
export type TidyRow =
  | Of<"spelling", { choices: Way[] }>
  | Of<"category", { choices: InCategory[] }>
  | Of<"duplicate", { choices: Twin[]; amount: number; day: string }>
  | Of<"payer", { amount: number }>
  | Of<"subcategory", { amount: number; category_id: string; category: string }>;

/** "14 itens", "1 item", "tudo em ordem": what the way to the page says of it. */
export const countWords = (n: number) => (n === 0 ? "tudo em ordem" : n === 1 ? "1 item" : `${thousands(n)} itens`);

/** What stands under the name of a row. `year`: the one of now, which a day does not say. */
export function rowWords(row: TidyRow, year: string) {
  if (row.part === "spelling") return `${row.choices.length} jeitos · ${launched(row.items)}`;
  if (row.part === "category") return row.choices.map((c) => `${c.category} ${thousands(c.items)}`).join(" · ");
  if (row.part === "duplicate") return `${row.items} iguais · ${longDay(row.day, year)} · ${uncut(row.amount)}`;
  const all = `${launched(row.items)} · ${uncut(row.amount)}`;
  return row.part === "payer" ? all : `${row.category} · ${all}`;
}

/** What its dialog begins with. */
export function leadWords(row: TidyRow, year: string) {
  if (row.part === "spelling") return `Escolha como fica escrito nos ${launched(row.items)}.`;
  if (row.part === "category") return `Em qual categoria ficam os ${launched(row.items)}?`;
  if (row.part === "duplicate") return `${row.items} iguais em ${longDay(row.day, year)}, de ${uncut(row.amount)}. Abra um deles para apagar.`;
  return rowWords(row, year);
}

/** One of the equal ones: its category, and how it was paid when that is known. */
export const twinWords = (t: Pick<Twin, "category" | "payment_method">) => [t.category, t.payment_method && methodLabel(t.payment_method)].filter(Boolean).join(" · ");

/** A thing to choose in a dialog: its name, how many have it, and how many would change if it were the one. */
export type Choice = { name: string; items: number; changes: number };
export function choicesOf(row: TidyRow): Choice[] {
  if (row.part !== "spelling" && row.part !== "category") return [];
  return row.choices.map((c, i) => ({ name: "category" in c ? c.category : c.description, items: c.items, changes: sent(row, `${i}`)?.ids.length ?? 0 }));
}

/**
 * What a choice sends to the change of many: the transactions to change, only those that are not so yet, and what is ticked
 * for them. `choice`: the place of the one chosen among `choices`, who paid, or the id of a subcategory. Null when nothing was.
 */
export function sent(row: TidyRow, choice: string): { ids: string[]; ticked: { description?: string; category?: string; payer?: string; subcategory?: string } } | null {
  if (row.part === "duplicate" || !choice.trim()) return null;
  if (row.part === "spelling") {
    // A description is saved without the spaces around it: when the way chosen has some, its own transactions change too.
    const description = row.choices[Number(choice)]?.description.trim();
    return description ? { ids: row.choices.filter((c) => c.description !== description).flatMap((c) => c.ids), ticked: { description } } : null;
  }
  if (row.part === "category") {
    const chosen = row.choices[Number(choice)];
    return chosen ? { ids: row.choices.filter((c) => c !== chosen).flatMap((c) => c.ids), ticked: { category: chosen.category_id } } : null;
  }
  return { ids: row.ids, ticked: row.part === "payer" ? { payer: choice.trim() } : { subcategory: choice } };
}

/** What was done, in the line at the foot: how many were changed. */
export const tidiedWords = (n: number) => `Arrumado: ${launched(n)}.`;
export const DISMISSED = "Não aparece mais.";
