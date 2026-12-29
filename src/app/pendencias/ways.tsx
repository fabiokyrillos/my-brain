"use client";

import { confirmProposal, dismissProposal } from "@/app/actions";
import { updateChore } from "@/app/lar/actions";
import { sending } from "@/components/delete-form";
import { type Outcome, WayOut, doneWith, formOf } from "@/components/tick";

/** The ways out of what waits in "Pendências" that are one press. Each ends in an action that a page already had. */

type Chore = { id: string; title: string; every_days: number; next_due_on: string };

/** Writes a chore as it is but for `change`; "Desfazer" writes it as it was. */
async function change(c: Chore, fields: { next_due_on?: string; is_active?: string }): Promise<Outcome> {
  const was = { id: c.id, title: c.title, every_days: String(c.every_days), next_due_on: c.next_due_on, is_active: "1" };
  const saved = await updateChore(null, formOf({ ...was, ...fields }));
  return typeof saved === "string" ? { error: saved } : { undo: sending(updateChore, was, saved.now) };
}

/** `restart`: today plus the chore's interval. */
export function ChoreWays({ c, restart }: { c: Chore; restart: string }) {
  return (
    <>
      <WayOut id={c.id} title={c.title} label="Fiz hoje" {...doneWith("chore", c.id)} />
      <WayOut title={c.title} label="Recomeçar de hoje" said="Tarefa recomeçada" run={() => change(c, { next_due_on: restart })} />
      <WayOut title={c.title} label="Pausar" said="Tarefa pausada" run={() => change(c, { is_active: "0" })} />
    </>
  );
}

export function ReminderDone({ id, title }: { id: string; title: string }) {
  return <WayOut id={id} title={title} label="Concluir" {...doneWith("reminder", id)} />;
}

export function ProposalWays({ id, title }: { id: string; title: string }) {
  const answer = async (action: typeof confirmProposal): Promise<Outcome> => {
    const error = await action(null, formOf({ id }));
    return error ? { error } : {};
  };
  return (
    <>
      <WayOut title={title} label="Confirmar" said="Lembrete criado" run={() => answer(confirmProposal)} />
      <WayOut title={title} label="Descartar" said="Sugestão descartada" run={() => answer(dismissProposal)} />
    </>
  );
}
