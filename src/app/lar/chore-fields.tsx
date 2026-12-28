import type { Chore, HouseMember } from "@/lib/house";
import type { Edit } from "@/components/edit-dialog";
import { deleteChore, updateChore } from "./actions";
import { ChoreFields } from "./chore-form";

/** The dialog of a chore, wherever it opens: its fields, how a save is undone, and how it is deleted. */
export const choreEdit = (c: Chore, members: HouseMember[], owner: string | null = null): Edit => ({
  title: "Editar tarefa",
  action: updateChore,
  fields: <ChoreFields c={c} members={members} owner={owner} />,
  before: { id: c.chore_id, title: c.title, every_days: String(c.every_days), next_due_on: c.next_due_on, assigned_to: owner ?? "", is_active: c.is_active ? "1" : "0" },
  remove: { action: deleteChore, id: c.chore_id, also: "Apaga também o histórico dela." },
});
