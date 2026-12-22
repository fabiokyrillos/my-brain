import type { Chore } from "@/lib/house";
import { Field, Select, inputClass, pairClass } from "@/components/fields";

const YES_NO = { "1": "Sim", "0": "Não" };

/** What a chore's dialog edits. `focus`: the field that it opens on, when it is not the first. */
export function ChoreFields({ c, focus }: { c: Chore; focus?: "every_days" }) {
  return (
    <>
      <input type="hidden" name="id" value={c.chore_id} />
      <Field label="Tarefa">
        <input name="title" defaultValue={c.title} required maxLength={120} className={inputClass} />
      </Field>
      <div className={pairClass}>
        <Field label="A cada quantos dias">
          <input data-focus={focus ? "" : undefined} type="number" name="every_days" defaultValue={c.every_days} required min={1} max={730} className={inputClass} />
        </Field>
        <Field label="Próximo vencimento">
          <input type="date" name="next_due_on" defaultValue={c.next_due_on} required className={inputClass} />
        </Field>
        <Field label="Ativa">
          <Select name="is_active" options={YES_NO} value={c.is_active ? "1" : "0"} />
        </Field>
      </div>
    </>
  );
}
