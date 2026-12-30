"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { ActionStrip } from "@/components/action-strip";
import { button } from "@/components/button";
import { LeaveButton } from "@/components/dialog";
import { sayOn } from "@/components/done-line";
import { Checked, Field, inputClass, lineClass } from "@/components/fields";
import { MoreDetails } from "@/components/more-details";
import { Notice } from "@/components/notice";
import { useProblems } from "@/components/problems";
import { sheetBody, sheetForm, useWholeSheet } from "@/components/sheet";
import { WorkButton } from "@/components/submit-button";
import { settle } from "@/components/unsaved";
import { isMonthEnd, monthLabel, repeatMonths } from "@/lib/finance";
import { type Filled, type Said, amountIs, byCustom, byHand, categoryRow, detailsLine, launchWords, otherKind, payerRow, timesOf } from "@/lib/launch";
import { addDays, isDate, localParts } from "@/lib/time";
import { BANKS, MONEY_KINDS, PAYMENT_METHODS, type MoneyKind } from "@/lib/vocab";
import { type Launched, type NewState, createTransaction, removeLaunched } from "../actions";
import { PayerField } from "../payer-field";
import { SubcategoryField, type WithSubcategories } from "../subcategory-field";
import { ByCustom, Choice } from "./choice";
import { NameField } from "./name-field";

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

/** What the form offers: `payers`, every payer there was; `last`, those of the last incomes; `used`, the ids of the categories, the most used first; `today`, when it was opened; `copied`: what is said over it when it is a copy. */
type Offers = { categories: Option[]; payers: string[]; last: string[]; used: string[]; today: string; timezone: string; copied: string | null };
export type Blank = Offers & { values: Values };

/** `launched`: in a sheet, what is done with it; on its own page it is said, and undone, on the page that it leads to. */
export function NewTransactionForm({ values, launched, ...offers }: Blank & { launched?: (launched: Launched) => void }) {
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
  /** Who said what, which outlives a refusal: what custom filled is still its own. */
  const [said, setSaid] = useState<Said>({});
  // After a refused send the form comes back with what was typed (React resets a form after its action).
  return <Form key={state.tries} state={state} action={action} pending={pending || Boolean(state.launched)} said={said} setSaid={setSaid} {...offers} />;
}

/** The day that it is, also when it turns while the form is open: "Hoje" is always of the day in which it is read. */
function useToday(first: string, timezone: string) {
  const [today, setToday] = useState(first);
  useEffect(() => {
    const look = () => setToday(localParts(new Date(), timezone).date);
    const timer = setInterval(look, 20_000);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [timezone]);
  return today;
}

const TIMES = ["2", "3", "10"];
const WAYS = (["credit_card", "pix", "boleto_debit", "cash"] as const).map((value) => ({ value, label: PAYMENT_METHODS[value] }));
const column = "flex min-w-0 flex-col gap-4";

function Form({
  state,
  action,
  pending,
  said,
  setSaid,
  categories,
  payers,
  last,
  used,
  today: opened,
  timezone,
  copied,
}: Offers & {
  state: NewState;
  action: (formData: FormData) => void;
  /** Being saved, or saved and on the way to its month: the form is not sent twice. */
  pending: boolean;
  said: Said;
  setSaid: (said: Said) => void;
}) {
  const v = state.values;
  const box = useRef<HTMLFormElement>(null);
  const whole = useWholeSheet();
  // In a sheet the form comes a moment after it: what changes from here on is asked about. The first thing to write has the focus.
  useEffect(() => {
    if (!box.current || state.tries > 0) return;
    if (whole) settle(box.current);
    box.current.querySelector<HTMLElement>("[name=amount]")?.focus({ preventScroll: true });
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
  const [amount, setAmount] = useState(v.amount);
  const [name, setName] = useState(v.description);
  const [filled, setFilled] = useState<Filled>({ categoryId: v.categoryId, subcategoryId: v.subcategoryId, method: v.method, bank: v.bank, counterparty: v.counterparty });
  const [times, setTimes] = useState(v.installments);
  const [total, setTotal] = useState(v.amountIsTotal);
  const [date, setDate] = useState(v.date);
  const [repeat, setRepeat] = useState(v.repeat);
  /** The answers that are given in a field of their own, or looked for among all of them. */
  const [own, setOwn] = useState({ category: false, payer: false, times: Boolean(v.installments) && !TIMES.includes(v.installments), day: false });
  const today = useToday(opened, timezone);

  const put = (next: { filled: Filled; said: Said }) => {
    setFilled(next.filled);
    setSaid(next.said);
  };
  const hand = (change: Partial<Filled>) => put(byHand({ filled, said }, change));
  const inKind = categories.filter((c) => c.kind === kind);
  const category = inKind.find((c) => c.id === filled.categoryId);
  /** One made here: the list comes with it only when the form is opened again. */
  const [made, setMade] = useState({ id: "", name: "" });
  const subcategory = [...(category?.subcategories ?? []), made].find((s) => s.id === filled.subcategoryId)?.name ?? "";
  const card = kind === "expense" && filled.method === "credit_card";
  const split = card && (own.times || times !== "");
  const months = isDate(date) ? repeatMonths(date) : [];
  const until = months.includes(repeat) ? repeat : "";
  const yesterday = addDays(today, -1);
  const otherDay = own.day || (date !== today && date !== yesterday);
  const { row, rest } = categoryRow(inKind, used, filled.categoryId);
  const answer = (c: Option) => ({ value: c.id, label: c.name });
  // A bank that is none of the list stays, in the copy of its transaction and where custom says so.
  const banks = [...BANKS, ...[...new Set([v.bank, filled.bank])].filter((b) => b && !(BANKS as readonly string[]).includes(b))];

  const turn = (k: MoneyKind) => {
    if (k === kind) return;
    setKind(k);
    put(otherKind({ filled, said }, k === v.kind ? v.categoryId : "", ""));
    setOwn({ ...own, category: false });
  };

  return (
    <form
      ref={box}
      action={action}
      noValidate
      onSubmit={problems.check}
      // A refused one comes back as it was written, and nothing of it is saved.
      data-unsaved={state.error ? "" : undefined}
      className={whole ? sheetForm : "flex grow flex-col gap-4 desk:max-w-4xl desk:grow-0"}
    >
      <div className={whole ? sheetBody : "contents"}>
        {copied ? <p className="text-body wrap-anywhere text-muted">{copied}</p> : null}
        <div className="flex flex-col gap-4 desk:grid desk:grid-cols-2 desk:gap-x-8">
          <div className={column}>
            <div className="flex flex-wrap rounded-panel bg-well p-1">
              {(Object.keys(MONEY_KINDS) as MoneyKind[]).map((k) => (
                <label
                  key={k}
                  className="press relative flex min-h-control min-w-max flex-1 basis-0 cursor-pointer items-center justify-center rounded-panel px-3 text-label text-muted has-checked:bg-night has-checked:text-on-night has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
                >
                  <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => turn(k)} className="sr-only" />
                  {MONEY_KINDS[k]}
                </label>
              ))}
            </div>
            <Checked>
              <label className="flex items-baseline gap-2 border-b-2 border-control font-display text-figure-l fit-figure-l/11.5 focus-within:border-ink has-aria-invalid:border-danger">
                <span aria-hidden className="text-figure-m text-muted">
                  R$
                </span>
                <input
                  name="amount"
                  inputMode="decimal"
                  aria-label="Valor"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                  placeholder="0,00"
                  autoComplete="off"
                  className="min-h-field w-full min-w-0 flex-1 bg-transparent py-1 font-display text-[length:inherit] outline-none"
                />
              </label>
            </Checked>
            <NameField
              kind={kind}
              value={name}
              type={setName}
              categoryOf={(id) => inKind.find((c) => c.id === id)?.name}
              known={(suggested) => {
                put(byCustom({ filled, said }, suggested, kind, (id) => inKind.some((c) => c.id === id)));
                setOwn({ ...own, category: false, payer: false });
                problems.clear();
              }}
            />
            {kind === "income" ? (
              <Choice
                question="De quem veio?"
                name="counterparty"
                value={filled.counterparty}
                answers={(own.payer ? last : payerRow(last, filled.counterparty)).map((p) => ({ value: p, label: p }))}
                choose={(counterparty) => {
                  hand({ counterparty });
                  setOwn({ ...own, payer: false });
                }}
                optional
                custom={said.counterparty === "custom"}
                other={{ label: "Outra pessoa", open: own.payer, press: () => setOwn({ ...own, payer: true }), takes: true }}
              >
                <PayerField value={filled.counterparty} names={payers} focus changed={(counterparty) => hand({ counterparty })} />
              </Choice>
            ) : null}
            <Choice
              question="Categoria"
              name="category_id"
              value={filled.categoryId}
              answers={row.map(answer)}
              more={rest.map(answer)}
              choose={(categoryId) => {
                hand({ categoryId });
                setOwn({ ...own, category: false });
              }}
              missing="Escolha a categoria."
              custom={said.categoryId === "custom"}
              other={rest.length > 0 ? { label: "Outra", open: own.category, press: () => setOwn({ ...own, category: !own.category }) } : undefined}
            />
          </div>

          <div className={column}>
            {kind === "expense" ? <Choice question="Como pagou?" name="payment_method" value={filled.method} answers={WAYS} choose={(method) => hand({ method })} missing="Escolha a forma de pagamento." custom={said.method === "custom"} /> : null}
            {card ? (
              <Times
                value={times}
                own={own.times}
                choose={(to, field) => {
                  // They are of a card: it stays chosen, whatever name comes after.
                  hand({ method: filled.method });
                  setTimes(to);
                  setOwn({ ...own, times: field });
                }}
              />
            ) : null}
            {split ? (
              <Choice
                question={amountIs(amount)}
                name="amount_is_total"
                value={total ? "1" : "0"}
                answers={[
                  { value: "1", label: "O total" },
                  { value: "0", label: "Cada parcela" },
                ]}
                choose={(is) => setTotal(is === "1")}
              />
            ) : null}
            <Choice
              question="Quando?"
              name="date"
              value={date}
              answers={[
                { value: today, label: "Hoje" },
                { value: yesterday, label: "Ontem" },
              ]}
              choose={(day) => {
                setDate(day);
                setOwn({ ...own, day: false });
              }}
              other={{ label: "Outro dia", open: otherDay, press: () => setOwn({ ...own, day: true }), takes: true }}
            >
              <Checked>
                <input type="date" name="date" aria-label="Data" autoFocus={own.day} value={date} onChange={(e) => setDate(e.target.value)} required className={lineClass} />
              </Checked>
            </Choice>
            <MoreDetails now={detailsLine({ kind, method: filled.method, split, subcategory, bank: filled.bank, repeat: until })}>
              {category ? null : <p className="text-meta text-muted">A subcategoria vem depois da categoria.</p>}
              <SubcategoryField
                key={filled.categoryId}
                category={category}
                value={filled.subcategoryId}
                onChange={(subcategoryId, called) => {
                  if (called) setMade({ id: subcategoryId, name: called });
                  hand({ subcategoryId });
                }}
              />
              {said.subcategoryId === "custom" ? <ByCustom /> : null}
              {kind === "income" ? (
                <Field label={<Asked words="Forma de pagamento" custom={said.method === "custom"} />}>
                  <select name="payment_method" value={filled.method} onChange={(e) => hand({ method: e.target.value })} className={lineClass}>
                    <option value="">—</option>
                    {WAYS.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
              {card ? (
                <Field label={<Asked words="Banco do cartão (opcional)" custom={said.bank === "custom"} />}>
                  <select name="bank" value={filled.bank} onChange={(e) => hand({ bank: e.target.value })} className={lineClass}>
                    <option value="">—</option>
                    {banks.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
              {split ? null : (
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
            </MoreDetails>
          </div>
        </div>
      </div>
      <ActionStrip>
        {notice ? (
          <Notice id={problems.notice} kind="danger" role="alert">
            {notice}
          </Notice>
        ) : null}
        <div className="flex w-full flex-wrap items-center gap-2 desk:justify-end">
          {whole ? <LeaveButton className={`${button.tonal} phone:hidden`}>Cancelar</LeaveButton> : null}
          <WorkButton type="submit" kind="primary" pending={pending} waiting="Lançando…" className="min-h-field phone:w-full">
            {launchWords(amount, split ? timesOf(times) : null)}
          </WorkButton>
        </div>
      </ActionStrip>
      {problems.said}
    </form>
  );
}

const Asked = ({ words, custom }: { words: string; custom: boolean }) => (
  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
    {words}
    {custom ? <ByCustom /> : null}
  </span>
);

/** "Em quantas vezes?", of a card: at once, or in instalments. At once, nothing of it is sent. */
function Times({ value, own, choose }: { value: string; own: boolean; choose: (value: string, own: boolean) => void }) {
  return (
    <Choice
      question="Em quantas vezes?"
      name={value ? "installments" : ""}
      value={value}
      answers={[{ value: "", label: "À vista" }, ...TIMES.map((n) => ({ value: n, label: `${n}x` }))]}
      choose={(n) => choose(n, false)}
      other={{ label: "Outra", open: own, press: () => choose(value, true), takes: true }}
    >
      <Checked>
        <input name="installments" type="number" inputMode="numeric" aria-label="Em quantas vezes, de 2 a 48" autoFocus min={2} max={48} value={value} onChange={(e) => choose(e.target.value, true)} required className={inputClass} />
      </Checked>
    </Choice>
  );
}
