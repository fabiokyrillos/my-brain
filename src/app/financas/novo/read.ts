import type { SupabaseClient } from "@supabase/supabase-js";
import { categoriesOf, lastPayers, launchCategories, monthsAfter, payerNames, readCategories, readForCopy } from "@/lib/finance";
import { readForLaunch } from "@/lib/recurring";
import { isDate, longDay, todayLocal } from "@/lib/time";
import { BANKS, MONEY_KIND_KEYS, PAYMENT_METHOD_KEYS, oneOf } from "@/lib/vocab";
import type { Blank, Values } from "./new-form";

/**
 * The form of a launch, for its page and for the sheet over another one. What its address says (`param`) may prefill it
 * ("Lançar agora" of a recurring cost does), name the recurring cost that was not launched (`custo`), whose amount is left to
 * be said, or name the one it is a copy of (`copia`, "Duplicar"): what that one says of itself comes a month later, and
 * nothing of where it came from.
 */
export async function readBlank(db: SupabaseClient, timezone: string, param: (name: string) => string): Promise<Blank> {
  const today = todayLocal(timezone);
  const [every, original, cost, payers, used, last] = await Promise.all([
    readCategories(db),
    readForCopy(db, param("copia")),
    readForLaunch(db, param("custo")),
    payerNames(db),
    launchCategories(db),
    lastPayers(db, today),
  ]);
  const category = cost?.categoryId ?? param("categoria");
  // An inactive category may only stay where it already is, and in a copy of it.
  const categories = MONEY_KIND_KEYS.flatMap((k) => categoriesOf(every, k, (c) => c.id === original?.category_id));

  const kind = oneOf(MONEY_KIND_KEYS, param("tipo")) ?? "expense";
  const blank = { subcategoryId: "", installments: "", amountIsTotal: false, counterparty: "", repeat: "" };
  const values: Values = original
    ? {
        ...blank,
        kind: original.kind,
        date: monthsAfter(original.occurred_on, 1),
        description: original.description,
        amount: original.amount.toFixed(2).replace(".", ","),
        categoryId: original.category_id,
        subcategoryId: original.subcategory_id ?? "",
        method: original.payment_method ?? "",
        bank: original.bank ?? "",
        counterparty: original.kind === "income" ? (original.counterparty ?? "") : "",
      }
    : {
        ...blank,
        kind,
        date: isDate(param("data")) ? param("data") : today,
        description: (cost?.description ?? param("descricao")).slice(0, 300),
        amount: param("valor").slice(0, 20),
        categoryId: categories.some((c) => c.id === category && c.kind === kind) ? category : "",
        method: oneOf(PAYMENT_METHOD_KEYS, cost?.method ?? param("forma")) ?? "",
        bank: oneOf(BANKS, param("banco")) ?? "",
      };

  return {
    values,
    categories: categories.map((c) => ({ id: c.id, kind: c.kind, name: c.is_active ? c.name : `${c.name} (inativa)`, subcategories: c.subcategories })),
    payers,
    used,
    last,
    today,
    timezone,
    copied: original ? `Cópia de ${original.description}, de ${longDay(original.occurred_on, today.slice(0, 4))}. Mude o que for diferente.` : null,
  };
}
