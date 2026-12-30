"use client";

import { confirmProposal, dismissProposal, undoProposal } from "@/app/actions";
import { updateChore } from "@/app/lar/actions";
import { createSuggested } from "@/app/lembretes/actions";
import { type Begun, NewReminder } from "@/app/lembretes/new-reminder";
import { button } from "@/components/button";
import { sending } from "@/components/delete-form";
import { inPlace } from "@/components/over";
import { Opener } from "@/components/sheet";
import { useTalk } from "@/components/shell";
import { type Outcome, WayOut, doneWith, formOf } from "@/components/tick";

/** The ways out of what waits in "Pendências" that are one press: one in its line, the others in its "⋯". Each ends in an action that a page already had. */

type Chore = { id: string; title: string; every_days: number; next_due_on: string };

/** Writes a chore as it is but for `change`; "Desfazer" writes it as it was. */
async function change(c: Chore, fields: { next_due_on?: string; is_active?: string }): Promise<Outcome> {
  const was = { id: c.id, title: c.title, every_days: String(c.every_days), next_due_on: c.next_due_on, is_active: "1" };
  const saved = await updateChore(null, formOf({ ...was, ...fields }));
  return typeof saved === "string" ? { error: saved } : { undo: sending(updateChore, was, saved.now) };
}

export const ChoreDone = ({ id, title }: { id: string; title: string }) => <WayOut id={id} title={title} label="Fiz hoje" {...doneWith("chore", id)} />;

/** `restart`: today plus the chore's interval. */
export function ChoreWays({ c, restart }: { c: Chore; restart: string }) {
  return (
    <>
      <WayOut inside title={c.title} label="Recomeçar de hoje" said="Tarefa recomeçada" run={() => change(c, { next_due_on: restart })} />
      <WayOut inside title={c.title} label="Pausar" said="Tarefa pausada" run={() => change(c, { is_active: "0" })} />
    </>
  );
}

export const ReminderDone = ({ id, title }: { id: string; title: string }) => <WayOut id={id} title={title} label="Concluir" {...doneWith("reminder", id)} />;

const answer = async (action: typeof confirmProposal, id: string): Promise<Outcome> => {
  const error = await action(null, formOf({ id }));
  return error ? { error } : { undo: sending(undoProposal, { id }) };
};

/** `again`: its moment has passed, and what it says is where the new one begins. */
export function ProposalDone({ id, title, again }: { id: string; title: string; again: { tz: string; begun: Begun } | null }) {
  if (!again) return <WayOut id={id} title={title} label="Criar" said="Lembrete criado" run={() => answer(confirmProposal, id)} />;
  return (
    <Opener look="tonal" label="Escolher outro dia" of={title} title="Novo lembrete">
      <NewReminder
        {...again}
        action={async (previous, typed) => (await createSuggested(id, previous, typed)) ?? { done: { text: "Lembrete criado", undo: sending(undoProposal, { id }), removed: true } }}
      />
    </Opener>
  );
}

/** `conversation`: the one it came from, when that is opened here. */
export function ProposalWays({ id, title, conversation }: { id: string; title: string; conversation: string | null }) {
  const { open } = useTalk();
  return (
    <>
      <WayOut inside title={title} label="Descartar" said="Sugestão descartada" run={() => answer(dismissProposal, id)} />
      {conversation ? (
        <button type="button" aria-haspopup="dialog" onClick={() => inPlace((from) => open({ to: "read", conversation, from: from ?? document.body }))} className={button.tonal}>
          Ver a conversa
        </button>
      ) : null}
    </>
  );
}
