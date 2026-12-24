import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { AREAS, type Area, KINDS, type Kind, VISIBILITIES, type Visibility } from "@/lib/vocab";

/** A day with its time does not wrap, and is longer than a day alone: large text stops growing a little before that of `lineClass`. */
const whenClass = `${inputClass} text-[min(1rem,5vw)]!`;

/** What is said of a record beside its words, in the form that writes one and in the one that edits it. `at`: its local minute. */
export function AboutFields({ kind, area, at, visibility, people }: { kind: Kind; area: Area | null; at: string; visibility: Visibility; people: string[] }) {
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
      <Field label="Pessoas (separadas por vírgula)">
        <input name="people" defaultValue={people.join(", ")} className={inputClass} />
      </Field>
    </>
  );
}
