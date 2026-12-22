import type { Metadata } from "next";
import { requireSession } from "@/lib/session";
import { isDate, todayLocal } from "@/lib/time";
import { categoriesOf, readCategories } from "@/lib/finance";
import { BANKS, MONEY_KIND_KEYS, PAYMENT_METHOD_KEYS, oneOf } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Page, PageHead } from "@/components/page";
import { NewTransactionForm, type Values } from "./new-form";

export const metadata: Metadata = { title: "Novo lançamento · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

/** A form for one transaction; the query string may prefill it (Recorrências' "Lançar" does). */
export default async function NewTransactionPage({ searchParams }: { searchParams: Search }) {
  const { supabase: db, timezone } = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const every = await readCategories(db);
  const categories = MONEY_KIND_KEYS.flatMap((k) => categoriesOf(every, k));

  const kind = oneOf(MONEY_KIND_KEYS, param("tipo")) ?? "expense";
  const values: Values = {
    kind,
    date: isDate(param("data")) ? param("data") : todayLocal(timezone),
    description: param("descricao").slice(0, 300),
    amount: param("valor").slice(0, 20),
    categoryId: categories.some((c) => c.id === param("categoria") && c.kind === kind) ? param("categoria") : "",
    method: oneOf(PAYMENT_METHOD_KEYS, param("forma")) ?? "",
    bank: oneOf(BANKS, param("banco")) ?? "",
    installments: "",
    amountIsTotal: false,
    counterparty: "",
  };

  return (
    <Page>
      <PageHead title="Novo lançamento" back={<BackLink href="/financas">Finanças</BackLink>} />
      <NewTransactionForm values={values} categories={categories.map((c) => ({ id: c.id, kind: c.kind, name: c.name }))} />
    </Page>
  );
}
