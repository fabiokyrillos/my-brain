"use client";

import { Field, Select, inputClass, lineClass, pairClass } from "@/components/fields";
import { MoreDetails } from "@/components/more-details";
import { type Began, SUMMARY_MAX, filledIn } from "@/lib/entries";
import { warnOptions } from "@/lib/expiries";
import { AREAS, type Area, KINDS, type Kind } from "@/lib/vocab";

/** A day with its time does not wrap, and is longer than a day alone: large text stops growing a little before that of `lineClass`. */
const whenClass = `${inputClass} fit-body/5`;

/** The day it expires and when to say so. `focus`: the form was opened for it. */
export function ExpiryFields({ expires, warn, focus = false }: { expires: string | null; warn: number; focus?: boolean }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="pb-1.5 text-label">Vencimento{focus ? "" : " (opcional)"}</legend>
      <div className={pairClass}>
        <Field label="Vence em">
          <input data-focus={focus ? "" : undefined} type="date" name="expires_on" min="1900-01-01" max="2199-12-31" defaultValue={expires ?? ""} aria-describedby="vencimento-onde" className={lineClass} />
        </Field>
        <Field label="Avisar">
          <Select name="warn_days" options={warnOptions(warn)} value={String(warn)} />
        </Field>
      </div>
      <p id="vencimento-onde" className="text-meta text-muted">
        Aparece em “Hoje” e em Casa, Datas, quando entrar no prazo.
      </p>
    </fieldset>
  );
}

/**
 * "Mais detalhes" of a record, in the form that writes one and in the one that edits it: what has an answer already, or
 * needs none. `at`: its local minute; `began`: what a form begins with, beside which it says what was filled in; `expiry`:
 * the day it expires, but where that is in sight, above. `today`: the local day.
 */
export function AboutFields({ title, kind, area, at, people, expiry, began, today, open, edits = false }: { title: string; kind: Kind; area: Area | null; at: string; people: string[]; expiry?: { expires: string | null; warn: number }; began: Began; today: string; open?: boolean; edits?: boolean }) {
  return (
    <MoreDetails of={`${edits ? "Título, tipo" : "Tipo"}, área, data${expiry ? ", vencimento" : ""} e pessoas`} filled={(form) => filledIn(form, began, today)} open={open}>
      <div className="flex flex-col gap-1.5">
        <Field label="Título (opcional)">
          {edits ? (
            <textarea name="summary" defaultValue={title} rows={2} aria-describedby="titulo-para-que" className={inputClass} />
          ) : (
            <input name="summary" defaultValue={title} maxLength={SUMMARY_MAX} autoComplete="off" aria-describedby="titulo-para-que" className={inputClass} />
          )}
        </Field>
        <p id="titulo-para-que" className="text-meta text-muted">
          Sem ele, o título na lista é o próprio texto.
        </p>
      </div>
      <div className={pairClass}>
        <Field label="Tipo">
          <Select name="kind" options={KINDS} value={kind} />
        </Field>
        <Field label="Área">
          <Select name="area" options={AREAS} value={area} empty="Sem área" />
        </Field>
        <Field label="Quando">
          <input type="datetime-local" name="occurred_at" defaultValue={at} className={whenClass} />
        </Field>
      </div>
      {expiry ? <ExpiryFields {...expiry} /> : null}
      <Field label="Pessoas (separadas por vírgula)">
        <input name="people" defaultValue={people.join(", ")} className={inputClass} />
      </Field>
    </MoreDetails>
  );
}

/** The fields of the dialog that edits a record, in the order of the form that wrote it; its own words are not among them. `toExpiry`: it was opened for the day it expires, which then is in sight. */
export function EntryFields({ id, whose, toExpiry = false, expires, warn, ...about }: { id: string; whose: React.ReactNode; toExpiry?: boolean; expires: string | null; warn: number } & Omit<React.ComponentProps<typeof AboutFields>, "expiry" | "edits">) {
  return (
    <>
      <input type="hidden" name="id" value={id} />
      {toExpiry ? <ExpiryFields expires={expires} warn={warn} focus /> : null}
      {whose}
      <AboutFields {...about} edits expiry={toExpiry ? undefined : { expires, warn }} />
    </>
  );
}
