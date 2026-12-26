"use client";

import { pill } from "@/components/button";
import { Notice } from "@/components/notice";
import { ActionStrip } from "@/components/action-strip";
import { WorkButton } from "@/components/submit-button";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useProblems } from "@/components/problems";
import { sayOn } from "@/components/done-line";
import { amountClass, Checked, Field, inputClass, lineClass, pairClass } from "@/components/fields";
import { Surface } from "@/components/surface";
import { sheetBody, sheetForm, useWholeSheet } from "@/components/sheet";
import { settle } from "@/components/unsaved";
import { PayerField } from "../payer-field";
import { SubcategoryField, type WithSubcategories } from "../subcategory-field";
import { isMonthEnd, monthLabel, repeatMonths } from "@/lib/finance";
import { isDate } from "@/lib/time";
import { BANKS, MONEY_KINDS, PAYMENT_METHODS, type MoneyKind } from "@/lib/vocab";
import { type Launched, type NewState, createTransaction, removeLaunched } from "../actions";

export type Values = {
  kind: MoneyKind;
  date: string;
  description: string;
  amount: string;
  categoryId: string;
  subcategoryId: string;
  method: string;
  bank: string;
  installments: string;
  amountIsTotal: boolean;
  counterparty: string;
  /** "Repetir todo mês até": the last month (`YYYY-MM`), or nothing for this one only. */
  repeat: string;
};

type Option = WithSubcategories & { kind: MoneyKind };

/** What the form shows and offers; `copied`: what is said over it when it is a copy. */
export type Blank = { values: Values; categories: Option[]; payers: string[]; copied: string | null };

/** `launched`: in a sheet, what is done with it; on its own page it is said, and undone, on the page that it leads to. */
export function NewTransactionForm({ values, categories, payers, copied, launched }: Blank & { launched?: (launched: Launched) => void }) {
  const router = useRouter();
  const launch = async (prev: NewState, formData: FormData) => {
    const next = await createTransaction(prev, formData);
    if (next.launched && launched) launched(next.launched);
    else if (next.launched) {
      const { to, text, ids, plan } = next.launched;
      sayOn(to, { text, undo: () => removeLaunched(ids, plan) });
      startTransition(() => router.push(to));
    }
    return next;
  };
  const [state, action, pending] = useActionState(launch, { error: null, values, tries: 0 } as NewState);
  // After a refused send the form comes back with what was typed (React resets a form after its action).
  return <Form key={state.tries} state={state} action={action} pending={pending || Boolean(state.launched)} categories={categories} payers={payers} copied={copied} />;
}

function Form({
  state,
  action,
  pending,
  categories,
  payers,
  copied,
}: {
  state: NewState;
  action: (formData: FormData) => void;
  /** Being saved, or saved and on the way to its month: the form is not sent twice. */
  pending: boolean;
  categories: Option[];
  payers: string[];
  copied: string | null;
}) {
  const v = state.values;
  const box = useRef<HTMLFormElement>(null);
  const whole = useWholeSheet();
  // In a sheet the form comes a moment after it: the focus goes to the first thing to write, and what changes from here on is asked about.
  useEffect(() => {
    if (!whole || !box.current || state.tries > 0) return;
    settle(box.current);
    box.current.querySelector<HTMLElement>("[name=amount]")?.focus();
  }, [whole, state.tries]);
  const problems = useProblems();
  const notice = problems.saying(state.error);
  // The form is made again with each answer, and says it at the field that it is about.
  const { answered } = problems;
  const told = useRef(false);
  useEffect(() => {
    if (told.current) return;
    told.current = true;
    if (state.error) answered(state.error, box.current);
  }, [state.error, answered]);
  const [kind, setKind] = useState<MoneyKind>(v.kind);
  const [category, setCategory] = useState(v.categoryId);
  const [subcategory, setSubcategory] = useState(v.subcategoryId);
  const [method, setMethod] = useState(v.method);
  const [split, setSplit] = useState(Boolean(v.installments));
  const [date, setDate] = useState(v.date);
  const [repeat, setRepeat] = useState(v.repeat);
  const card = kind === "expense" && method === "credit_card";
  const months = isDate(date) ? repeatMonths(date) : [];
  const until = months.includes(repeat) ? repeat : "";
  // A subcategory is of its category: it goes with it.
  const choose = (id: string) => {
    setCategory(id);
    setSubcategory("");
  };
  // The bank of the original stays in its copy, even when it is not one of the list.
  const banks = [...BANKS, ...(v.bank && !(BANKS as readonly string[]).includes(v.bank) ? [v.bank] : [])];

  return (
    <form
      ref={box}
      action={action}
      noValidate
      onSubmit={problems.check}
      // A refused one comes back as it was written, and nothing of it is saved.
      data-unsaved={state.error ? "" : undefined}
      className={whole ? sheetForm : "flex grow flex-col gap-3 desk:max-w-2xl desk:grow-0"}
    >
      <div className={whole ? sheetBody : "contents"}>
        {copied ? <p className="text-body wrap-anywhere text-muted">{copied}</p> : null}
        <div className="flex flex-wrap gap-2">
          {(Object.keys(MONEY_KINDS) as MoneyKind[]).map((k) => (
            <label
              key={k}
              className={`${pill(kind === k)} flex-1 justify-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink`}
            >
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => {
                  setKind(k);
                  choose(k === v.kind ? v.categoryId : "");
                }}
                className="sr-only"
              />
              {MONEY_KINDS[k]}
            </label>
          ))}
        </div>
        <Checked>
          <Surface as="label" className="flex flex-col gap-1 text-label">
            {card && split ? "Valor, da parcela ou total: diga abaixo" : "Valor"}
            <span className="flex flex-wrap items-baseline gap-x-2 font-display text-figure-l fit-figure-l/11.5">
              <span aria-hidden>R$</span>
              <input
                name="amount"
                inputMode="decimal"
                defaultValue={v.amount}
                required
                placeholder="0,00"
                autoComplete="off"
                className={amountClass}
              />
            </span>
          </Surface>
        </Checked>
        <Field label="Descrição">
          <input name="description" defaultValue={v.description} required maxLength={300} className={inputClass} />
        </Field>
        <div className={pairClass}>
          <div className="flex min-w-0 flex-col gap-3">
            <Field label="Categoria">
              <select name="category_id" value={category} onChange={(e) => choose(e.target.value)} required className={lineClass}>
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
            <SubcategoryField key={category} category={categories.find((c) => c.id === category)} value={subcategory} onChange={setSubcategory} />
          </div>
          <Field label="Forma de pagamento">
            <select name="payment_method" value={method} onChange={(e) => setMethod(e.target.value)} required={kind === "expense"} className={lineClass}>
              <option value="">{kind === "expense" ? "Escolha" : "—"}</option>
              {Object.entries(PAYMENT_METHODS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Data">
            <input type="date" name="date" value={date} onChange={(e) => setDate(e.target.value)} required className={lineClass} />
          </Field>
          {card && split ? null : (
            <Field label="Repetir todo mês até">
              <select name="repeat" value={until} onChange={(e) => setRepeat(e.target.value)} className={lineClass}>
                <option value="">Só este</option>
                {months.map((m) => (
                  <option key={m} value={m}>
                    {monthLabel(m)}
                  </option>
                ))}
              </select>
              {until && isMonthEnd(date) ? <span className="text-meta text-muted">Cai no último dia de cada mês.</span> : null}
            </Field>
          )}
        </div>

        {kind === "income" ? (
          <PayerField value={v.counterparty} names={payers} />
        ) : null}

        {card ? (
          <Surface on="well" className="flex flex-col gap-2">
            <Field label="Banco do cartão (opcional)">
              <select name="bank" defaultValue={v.bank} className={lineClass}>
                <option value="">—</option>
                {banks.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex min-h-control items-center gap-3">
              <input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} className="size-5" />
              Parcelado
            </label>
            {split ? (
              <>
                <Field label="Em quantas vezes">
                  <input name="installments" type="number" min={2} max={48} defaultValue={v.installments || "2"} required className={inputClass} />
                </Field>
                <fieldset className="flex flex-col">
                  <legend className="text-label">O valor acima é</legend>
                  <label className="flex min-h-control items-center gap-3">
                    <input type="radio" className="size-5" name="amount_is_total" value="0" defaultChecked={!v.amountIsTotal} /> valor da parcela
                  </label>
                  <label className="flex min-h-control items-center gap-3">
                    <input type="radio" className="size-5" name="amount_is_total" value="1" defaultChecked={v.amountIsTotal} /> valor total
                  </label>
                </fieldset>
              </>
            ) : null}
          </Surface>
        ) : null}
      </div>
      <ActionStrip>
        {notice ? (
          <Notice id={problems.notice} kind="danger" role="alert">
            {notice}
          </Notice>
        ) : null}
        <WorkButton type="submit" kind="primary" pending={pending} waiting="Lançando…" className="min-h-field">
          Lançar
        </WorkButton>
      </ActionStrip>
      {problems.said}
    </form>
  );
}
