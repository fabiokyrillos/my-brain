import { Field, Select, inputClass, lineClass, pairClass } from "@/components/fields";
import { warnOptions } from "@/lib/expiries";
import { AREAS, type Area, KINDS, type Kind, VISIBILITIES, type Visibility } from "@/lib/vocab";

/** A day with its time does not wrap, and is longer than a day alone: large text stops growing a little before that of `lineClass`. */
const whenClass = `${inputClass} text-[min(1rem,5vw)]!`;

/**
 * What is said of a record beside its words, in the form that writes one and in the one that edits it. `at`: its local
 * minute; `focus`: the form was opened for the day it expires.
 */
export function AboutFields({ kind, area, at, visibility, expires, warn, people, focus = false }: { kind: Kind; area: Area | null; at: string; visibility: Visibility; expires: string | null; warn: number; people: string[]; focus?: boolean }) {
  return (
    <>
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
        <Field label="De quem">
          <Select name="visibility" options={VISIBILITIES} value={visibility} />
        </Field>
      </div>
      <fieldset className="flex min-w-0 flex-col gap-1.5">
        <legend className="pb-1.5 text-label">Vencimento (opcional)</legend>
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
      <Field label="Pessoas (separadas por vírgula)">
        <input name="people" defaultValue={people.join(", ")} className={inputClass} />
      </Field>
    </>
  );
}
