"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { button } from "@/components/button";
import { LeaveButton, useCloseSheet } from "@/components/dialog";
import { Fold } from "@/components/disclosure";
import { OFFLINE, useSay } from "@/components/done-line";
import { inputClass, lineClass } from "@/components/fields";
import { Icon } from "@/components/icons";
import { Notice } from "@/components/notice";
import { Sheet } from "@/components/sheet";
import { WorkButton } from "@/components/submit-button";
import { type Card, type Summary, launched, offeredOf, thousands } from "@/lib/bulk";
import { type Category, categoriesOf, formatMoney, signedMoney } from "@/lib/finance";
import { PAYMENT_METHODS } from "@/lib/vocab";
import { type Before, type Checked, type Ticked, changeMany, checkMany } from "./many-actions";
import { PAYERS } from "./payer-field";
import { SubcategoryField } from "./subcategory-field";

type Props = {
  at: string;
  ids: string[];
  summary: Summary;
  categories: Category[];
  /** What was chosen is no longer all there. */
  changed: () => void;
  done: (count: number, before: Before) => void;
  closed: () => void;
};

const body = "flex min-h-0 shrink basis-[34rem] flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-1 pb-4";
/** The choice of an income that has no payment method: a select has no other way to say it. */
const NONE = "none";

/** "Editar N lançamentos": what to change, then what that would do, and only then the change. */
export function EditMany(props: Props) {
  const [checked, setChecked] = useState<Checked | null>(null);
  const { count } = props.summary;
  return (
    <Sheet title={checked ? "Conferir antes de mudar" : count === 1 ? "Editar 1 lançamento" : `Editar ${launched(count)}`} closed={props.closed}>
      <Steps {...props} checked={checked} setChecked={setChecked} />
    </Sheet>
  );
}

function Steps({ at, ids, summary, categories, changed, done, checked, setChecked }: Props & { checked: Checked | null; setChecked: (checked: Checked | null) => void }) {
  const close = useCloseSheet();
  const say = useSay();
  /** What is typed in each field, ticked or not, so that going back finds it. */
  const [values, setValues] = useState({ category: "", subcategory: "", description: "", method: "", payer: "" });
  const [on, setOn] = useState({ category: false, subcategory: false, description: false, method: false, payer: false });
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const top = useRef<HTMLDivElement>(null);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);
  // The other step begins at its top, for the eye and for a screen reader.
  const step = checked ? 2 : 1;
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    top.current?.focus();
  }, [step]);

  type Name = keyof typeof values;
  const names = Object.keys(values) as Name[];
  const good: Record<Name, boolean> = { category: values.category !== "", subcategory: true, description: values.description.trim() !== "", method: values.method !== "", payer: true };
  const ready = names.some((k) => on[k]) && names.every((k) => !on[k] || good[k]);

  const stopped = (answer: { changed: true } | { error: string }) => {
    if ("changed" in answer) {
      close();
      changed();
    } else if (gone.current) say(answer);
    else setProblem(answer.error);
  };
  const check = () => {
    if (pending || !ready) return;
    setProblem(null);
    const ticked: Ticked = Object.fromEntries(names.filter((k) => on[k]).map((k) => [k, k === "method" && values.method === NONE ? "" : values[k]]));
    start(async () => {
      const answer = await checkMany(at, ids, ticked).catch(() => ({ error: OFFLINE }));
      if (gone.current) return;
      if ("review" in answer) setChecked(answer);
      else stopped(answer);
    });
  };
  const change = () => {
    if (!checked) return;
    setProblem(null);
    start(async () => {
      const answer = await changeMany(ids, checked.summary.count, checked.changes).catch(() => ({ error: OFFLINE_NOW }));
      if (!("before" in answer)) return stopped(answer);
      close();
      done(answer.before.length, answer.before);
    });
  };

  const { only, instalments } = summary;
  /** The category whose subcategories are offered, as it is with "Categoria" ticked or not; what was chosen of another is let go. */
  const offered = (ticked = on.category, picked = values.category) => offeredOf(categories, summary, ticked, picked);
  const of = offered();
  const setCategory = (ticked: boolean, picked: string) => {
    const same = offered(ticked, picked)?.id === of?.id;
    setOn({ ...on, category: ticked, subcategory: same && on.subcategory });
    setValues({ ...values, category: picked, subcategory: same ? values.subcategory : "" });
  };
  const tick = (name: Name, label: string, change: (ticked: boolean) => void) => (
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" checked={on[name]} onChange={(e) => change(e.target.checked)} className="size-5 shrink-0" />
      <span className="min-w-0">{label}</span>
    </label>
  );
  const field = (name: Name, label: string, control: (props: { id: string; disabled: boolean; "aria-label": string }) => React.ReactNode, under?: string) => (
    <div className="flex flex-col gap-1">
      {tick(name, label, (ticked) => (name === "category" ? setCategory(ticked, values.category) : setOn({ ...on, [name]: ticked })))}
      {control({ id: name, disabled: !on[name], "aria-label": `${label}: o novo valor` })}
      {under && on[name] ? <p className="text-meta text-muted">{under}</p> : null}
    </div>
  );
  const type = (name: Name) => (e: { target: { value: string } }) => setValues({ ...values, [name]: e.target.value });
  const off = "disabled:bg-surface disabled:text-muted";
  const options = (of: Record<string, string>) =>
    Object.entries(of).map(([k, v]) => (
      <option key={k} value={k}>
        {v}
      </option>
    ));

  const first = (
    <form
      className="contents"
      data-unsaved={names.some((k) => on[k] || values[k] !== "") ? "" : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        check();
      }}
    >
      <div ref={top} tabIndex={-1} className={`${body} outline-none`}>
        <About summary={summary} />
        <p>Marque o que quer mudar. O resto fica como está.</p>
        {only ? (
          field("category", "Categoria", (p) => (
            <select {...p} value={values.category} onChange={(e) => setCategory(on.category, e.target.value)} className={`${lineClass} ${off}`}>
              <option value="">Escolha</option>
              {options(Object.fromEntries(categoriesOf(categories, only).map((c) => [c.id, c.name])))}
            </select>
          ))
        ) : (
          <p className="text-muted">Despesas e receitas juntas não trocam de categoria.</p>
        )}
        {of ? (
          <div className="flex flex-col gap-1">
            {tick("subcategory", "Subcategoria", (ticked) => setOn({ ...on, subcategory: ticked }))}
            {on.subcategory ? (
              <>
                <SubcategoryField key={of.id} category={of} value={values.subcategory} onChange={(id) => setValues((now) => ({ ...now, subcategory: id }))} legend={`Subcategoria de ${of.name}`} />
                <p className="text-meta text-muted">Vazia, tira a subcategoria.</p>
              </>
            ) : null}
          </div>
        ) : null}
        {field("description", "Descrição", (p) => (
          <input {...p} value={values.description} onChange={type("description")} maxLength={300} autoComplete="off" className={`${inputClass} ${off}`} />
        ))}
        {instalments === 0 ? (
          field("method", "Forma de pagamento", (p) => (
            <select {...p} value={values.method} onChange={type("method")} className={`${lineClass} ${off}`}>
              <option value="">Escolha</option>
              {options(PAYMENT_METHODS)}
              {only === "income" ? <option value={NONE}>Sem forma de pagamento</option> : null}
            </select>
          ))
        ) : (
          <p className="text-muted">Há parcelas na seleção, e parcela fica no cartão.</p>
        )}
        {only === "income"
          ? field(
              "payer",
              "De quem",
              (p) => <input {...p} value={values.payer} onChange={type("payer")} list={PAYERS} maxLength={120} autoComplete="off" className={`${inputClass} ${off}`} />,
              "Vazio, tira de quem veio.",
            )
          : null}
        <p className="text-meta text-muted">Data e valor não mudam em lote: cada lançamento tem os seus.</p>
      </div>
      <Foot problem={problem}>
        <LeaveButton className={`${button.text} cursor-pointer`}>Cancelar</LeaveButton>
        <WorkButton type="submit" kind="primary" pending={pending} disabled={!ready} className="max-w-full cursor-pointer px-[min(1.25rem,5vw)]! disabled:cursor-default">
          Conferir
        </WorkButton>
      </Foot>
    </form>
  );
  if (!checked) return first;

  const { count } = checked.summary;
  const { review } = checked;
  return (
    <>
      <div ref={top} tabIndex={-1} className={`${body} outline-none`}>
        <About summary={checked.summary} />
        {review.nothing ? <p className="font-bold">Nada mudaria: {count === 1 ? "já está assim" : "todos já estão assim"}.</p> : null}
        {review.cards.map((card) => (
          <Change key={card.name} card={card} count={count} />
        ))}
        {review.instalments ? <Notice kind="warning">{review.instalments}</Notice> : null}
        <Fold list label={count === 1 ? "Ver o lançamento" : `Ver os ${launched(count)}`}>
          <ul className="divide-y divide-line">
            {checked.rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
                <span className="flex min-w-0 flex-1 basis-32 flex-col wrap-anywhere">
                  <span>{r.description}</span>
                  <span className="text-meta text-muted">
                    {r.day} · {r.category}
                  </span>
                </span>
                <span className={`ml-auto font-bold whitespace-nowrap ${r.kind === "income" ? "text-positive" : ""}`}>{r.kind === "income" ? signedMoney(r.amount) : formatMoney(r.amount)}</span>
              </li>
            ))}
          </ul>
        </Fold>
      </div>
      <Foot problem={problem}>
        <button
          type="button"
          onClick={() => {
            if (pending) return;
            setProblem(null);
            setChecked(null);
          }}
          className={`${button.text} cursor-pointer`}
        >
          Voltar
        </button>
        <WorkButton kind="primary" pending={pending} disabled={review.nothing} onClick={change} className="max-w-full cursor-pointer px-[min(1.25rem,5vw)]! disabled:cursor-default">
          {count === 1 ? "Mudar 1 lançamento" : `Mudar ${launched(count)}`}
        </WorkButton>
      </Foot>
    </>
  );
}

/** With no answer nobody knows whether it was done: it does not say that nothing changed. */
const OFFLINE_NOW = `${OFFLINE} Antes, veja na lista se eles já mudaram.`;

/** "37 despesas · de 3 de janeiro a 28 de novembro de 2026 · R$ 1.284,30" */
const About = ({ summary: s }: { summary: Summary }) => (
  <p className="text-label text-muted">
    {s.kinds} · {s.days}
    {s.spent ? <> · <span className="font-bold whitespace-nowrap text-ink">{s.spent}</span></> : null}
    {s.received ? <> · <span className="font-bold whitespace-nowrap text-positive">{s.received}</span></> : null}
  </p>
);

/** One thing that changes: how it is today, and how it would be. */
const Change = ({ card, count }: { card: Card; count: number }) => (
  <section className="flex flex-col gap-1 rounded-card bg-surface p-3 wrap-anywhere">
    <h3>{card.name}</h3>
    <p>
      <span className="text-meta text-muted">Hoje </span>
      {card.now}
      {card.more ? ` ${card.more}` : null}
    </p>
    <p className="flex items-start gap-2 font-bold">
      <Icon name="up" size={18} stroke={2.6} className="mt-0.5 shrink-0 rotate-90" />
      <span className="min-w-0">
        <span className="sr-only">Vai ficar: </span>
        {card.to}
        {count === 1 ? "" : `, nos ${thousands(count)}`}
      </span>
    </p>
    {card.already ? <p className="text-meta text-muted">{card.already}</p> : null}
    {card.note ? <p className="text-meta text-muted">{card.note}</p> : null}
  </section>
);

const Foot = ({ problem, children }: { problem: string | null; children: React.ReactNode }) => (
  <div className="flex shrink-0 flex-col gap-2 border-t border-line px-4 py-3">
    {problem ? (
      <Notice kind="danger" role="alert">
        {problem}
      </Notice>
    ) : null}
    <div className="flex flex-wrap items-center justify-end gap-x-4">{children}</div>
  </div>
);
