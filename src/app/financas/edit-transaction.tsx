import type { Edit } from "@/components/edit-dialog";
import { Field, Select, inputClass, lineClass, sideClass } from "@/components/fields";
import { type Category, type Details, type Transaction, categoriesOf, formatMoney, shortDate } from "@/lib/finance";
import { BANKS, PAYMENT_METHODS } from "@/lib/vocab";
import { deleteTransaction, updateTransaction } from "./actions";
import { PayerField } from "./payer-field";
import { CategoryFields } from "./subcategory-field";

/** The dialog of one transaction; for an instalment, of that row only. */
export function editTransaction(t: Transaction, categories: Category[], extra: Details | undefined): Edit & { name: string; look: "line" } {
  const options = categoriesOf(categories, t.kind, (c) => c.name === t.category).map((c) => ({ id: c.id, name: c.is_active ? c.name : `${c.name} (inativa)`, subcategories: c.subcategories }));
  const current = categories.find((c) => c.kind === t.kind && c.name === t.category);
  const subcategory = current?.subcategories.find((s) => s.name === t.subcategory)?.id ?? "";
  const bank = extra?.bank ?? null;
  const banks = Object.fromEntries([...BANKS, ...(bank && !(BANKS as readonly string[]).includes(bank) ? [bank] : [])].map((b) => [b, b]));
  const imported = extra?.statement_imports;
  const about = [
    extra?.statement_text && `Na fatura: ${extra.statement_text}`,
    imported &&
      `Importado da fatura ${imported.bank} com vencimento em ${shortDate(imported.invoice_due_on)} de ${imported.invoice_due_on.slice(0, 4)}${imported.file_name ? ` (${imported.file_name})` : ""}`,
  ].filter(Boolean);
  return {
    look: "line",
    name: `Editar: ${t.description}, ${formatMoney(t.amount)}`,
    title: "Editar lançamento",
    action: updateTransaction,
    remove: { action: deleteTransaction, id: t.id },
    // A purchase in instalments is not copied by one of them, nor is a refund: the form launches only what is above zero.
    copy: t.installment_plan_id || t.installment_number || t.amount <= 0 ? undefined : `/financas/novo?copia=${t.id}`,
    about:
      about.length > 0 ? (
        <div className="flex flex-col gap-0.5 text-meta wrap-anywhere text-muted">
          {about.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      ) : null,
    note: t.installment ? <p className="text-meta text-muted">Muda só esta parcela.</p> : null,
    fields: (
      <>
        <input type="hidden" name="id" value={t.id} />
        <Field label="Descrição">
          <input name="description" defaultValue={t.description} required className={inputClass} />
        </Field>
        <div className={sideClass}>
          <Field label="Valor (R$)">
            <input name="amount" inputMode="decimal" defaultValue={t.amount.toFixed(2).replace(".", ",")} required className={inputClass} />
          </Field>
          <Field label="Data">
            <input type="date" name="occurred_on" defaultValue={t.occurred_on} required className={lineClass} />
          </Field>
        </div>
        {/* Mounted again when what is saved changes, as a Select is. */}
        <CategoryFields key={`${current?.id}|${subcategory}`} options={options} value={current?.id ?? ""} subcategory={subcategory}>
          <Field label="Forma de pagamento">
            <Select name="payment_method" options={PAYMENT_METHODS} value={t.payment_method} empty={t.kind === "income" ? "—" : undefined} />
          </Field>
        </CategoryFields>
        {t.kind === "expense" && t.payment_method === "credit_card" ? (
          <Field label="Banco do cartão">
            <Select name="bank" options={banks} value={bank} empty="—" />
          </Field>
        ) : null}
        {t.kind === "income" ? <PayerField value={t.counterparty ?? ""} /> : null}
      </>
    ),
  };
}
