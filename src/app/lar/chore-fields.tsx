import type { Chore, HouseMember } from "@/lib/house";
import type { Edit } from "@/components/edit-dialog";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { deleteChore, updateChore } from "./actions";

const YES_NO = { "1": "Sim", "0": "Não" };

/** "Quem faz": a fixed owner does not keep the other from doing it. */
export function WhoDoes({ members, value = null }: { members: HouseMember[]; value?: string | null }) {
  return (
    <Field label="Quem faz">
      <Select name="assigned_to" options={Object.fromEntries(members.map((m) => [m.id, m.display_name]))} value={value} empty="Revezamos" />
    </Field>
  );
}

/** The dialog of a chore, wherever it opens: its fields, how a save is undone, and how it is deleted. */
export const choreEdit = (c: Chore, members: HouseMember[], owner: string | null = null): Edit => ({
  title: "Editar tarefa",
  action: updateChore,
  fields: <ChoreFields c={c} members={members} owner={owner} />,
  before: { id: c.chore_id, title: c.title, every_days: String(c.every_days), next_due_on: c.next_due_on, assigned_to: owner ?? "", is_active: c.is_active ? "1" : "0" },
  remove: { action: deleteChore, id: c.chore_id, also: "Apaga também o histórico dela." },
});

/** What a chore's dialog edits. `owner`: who always does it. `focus`: the field that it opens on, when it is not the first. */
export function ChoreFields({ c, members, owner = null, focus }: { c: Chore; members: HouseMember[]; owner?: string | null; focus?: "every_days" }) {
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
        <WhoDoes members={members} value={owner} />
        <Field label="Ativa">
          <Select name="is_active" options={YES_NO} value={c.is_active ? "1" : "0"} />
        </Field>
      </div>
    </>
  );
}
