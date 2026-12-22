"use client";

import { Notice } from "@/components/notice";
import { ActionStrip } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { useActionState, useState } from "react";
import { Field, inputClass, pairClass } from "@/components/fields";
import { BANKS, MONEY_KINDS, PAYMENT_METHODS, type MoneyKind } from "@/lib/vocab";
import { createTransaction, type NewState } from "../actions";

export type Values = {
  kind: MoneyKind;
  date: string;
  description: string;
  amount: string;
  categoryId: string;
  method: string;
  bank: string;
  installments: string;
  amountIsTotal: boolean;
  counterparty: string;
};

type Option = { id: string; kind: MoneyKind; name: string };

export function NewTransactionForm({ values, categories }: { values: Values; categories: Option[] }) {
  const [state, action] = useActionState(createTransaction, { error: null, values, tries: 0 } as NewState);
  // After a refused send the form comes back with what was typed (React resets a form after its action).
  return <Form key={state.tries} state={state} action={action} categories={categories} />;
}

function Form({
  state,
  action,
  categories,
}: {
  state: NewState;
  action: (formData: FormData) => void;
  categories: Option[];
}) {
  const v = state.values;
  const [kind, setKind] = useState<MoneyKind>(v.kind);
  const [method, setMethod] = useState(v.method);
  const [split, setSplit] = useState(Boolean(v.installments));
  const card = kind === "expense" && method === "credit_card";

  return (
    <form action={action} className="flex grow flex-col gap-3">
      <div className="flex gap-1 rounded-card bg-surface p-1 text-meta">
        {(Object.keys(MONEY_KINDS) as MoneyKind[]).map((k) => (
          <label key={k} className={`flex-1 cursor-pointer rounded-field py-1.5 text-center ${kind === k ? "bg-white font-bold shadow-sm" : "text-muted"}`}>
            <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
            {MONEY_KINDS[k]}
          </label>
        ))}
      </div>
      <Field label="Descrição">
        <input name="description" defaultValue={v.description} required maxLength={300} className={inputClass} />
      </Field>
      <div className={pairClass}>
        <Field label="Data">
          <input type="date" name="date" defaultValue={v.date} required className={inputClass} />
        </Field>
        <Field label={card && split ? "Valor (R$), veja abaixo" : "Valor (R$)"}>
          <input name="amount" inputMode="decimal" defaultValue={v.amount} required placeholder="0,00" className={inputClass} />
        </Field>
        <Field label="Categoria">
          <select key={kind} name="category_id" defaultValue={kind === v.kind ? v.categoryId : ""} required className={inputClass}>
            <option value="">Escolha</option>
            {categories
              .filter((c) => c.kind === kind)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Forma de pagamento">
          <select name="payment_method" value={method} onChange={(e) => setMethod(e.target.value)} required={kind === "expense"} className={inputClass}>
            <option value="">{kind === "expense" ? "Escolha" : "—"}</option>
            {Object.entries(PAYMENT_METHODS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {kind === "income" ? (
        <Field label="De quem (opcional)">
          <input name="counterparty" defaultValue={v.counterparty} maxLength={120} className={inputClass} />
        </Field>
      ) : null}

      {card ? (
        <div className="flex flex-col gap-2 rounded-card bg-surface px-3 py-3">
          <Field label="Banco do cartão (opcional)">
            <select name="bank" defaultValue={v.bank} className={inputClass}>
              <option value="">—</option>
              {BANKS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-meta">
            <input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} />
            Parcelado
          </label>
          {split ? (
            <>
              <Field label="Em quantas vezes">
                <input name="installments" type="number" min={2} max={48} defaultValue={v.installments || "2"} required className={inputClass} />
              </Field>
              <fieldset className="flex flex-col gap-1 text-meta">
                <legend className="text-muted">O valor acima é</legend>
                <label className="flex items-center gap-2">
                  <input type="radio" name="amount_is_total" value="0" defaultChecked={!v.amountIsTotal} /> valor da parcela
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" name="amount_is_total" value="1" defaultChecked={v.amountIsTotal} /> valor total
                </label>
              </fieldset>
            </>
          ) : null}
        </div>
      ) : null}

      <ActionStrip>
        <div className="flex flex-col gap-2.5">
          {state.error ? (
            <Notice kind="danger" role="alert">
              {state.error}
            </Notice>
          ) : null}
          <SubmitButton kind="primary" waiting="Lançando…" className="min-h-12">
            Lançar
          </SubmitButton>
        </div>
      </ActionStrip>
    </form>
  );
}
