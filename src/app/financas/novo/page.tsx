import type { Metadata } from "next";
import { requireSession } from "@/lib/session";
import { isDate, longDay, todayLocal } from "@/lib/time";
import { categoriesOf, monthsAfter, payerNames, readCategories, readForCopy } from "@/lib/finance";
import { BANKS, MONEY_KIND_KEYS, PAYMENT_METHOD_KEYS, oneOf } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Page, PageHead } from "@/components/page";
import { NewTransactionForm, type Values } from "./new-form";

export const metadata: Metadata = { title: "Novo lançamento · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

/**
 * A form for one transaction; the query string may prefill it ("Lançar agora" of a recurring cost does), or name the one it is a
 * copy of (`copia`, "Duplicar"): what that one says of itself comes a month later, and nothing of where it came from.
 */
export default async function NewTransactionPage({ searchParams }: { searchParams: Search }) {
  const { supabase: db, timezone } = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const today = todayLocal(timezone);
  const [every, original, payers] = await Promise.all([readCategories(db), readForCopy(db, param("copia")), payerNames(db)]);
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
        description: param("descricao").slice(0, 300),
        amount: param("valor").slice(0, 20),
        categoryId: categories.some((c) => c.id === param("categoria") && c.kind === kind) ? param("categoria") : "",
        method: oneOf(PAYMENT_METHOD_KEYS, param("forma")) ?? "",
        bank: oneOf(BANKS, param("banco")) ?? "",
      };

  return (
    <Page>
      <PageHead title="Novo lançamento" back={<BackLink href="/financas">Finanças</BackLink>} />
      {original ? (
        <p className="text-body wrap-anywhere text-muted">
          Cópia de {original.description}, de {longDay(original.occurred_on, today.slice(0, 4))}. Mude o que for diferente.
        </p>
      ) : null}
      <NewTransactionForm
        key={original?.id}
        values={values}
        categories={categories.map((c) => ({ id: c.id, kind: c.kind, name: c.is_active ? c.name : `${c.name} (inativa)`, subcategories: c.subcategories }))}
        payers={payers}
      />
    </Page>
  );
}
