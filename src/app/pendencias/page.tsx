import type { Metadata } from "next";
import { dayText, everyText, houseToday, readMembers, readOwners } from "@/lib/house";
import { readPending } from "@/lib/pending";
import { requireSession } from "@/lib/session";
import { counted } from "@/lib/text";
import { addDays, localParts } from "@/lib/time";
import { RECURRENCES } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Block, Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { EditDialog } from "@/components/edit-dialog";
import { Page, PageHead } from "@/components/page";
import { OpenTalk } from "@/components/shell";
import { updateChore } from "../lar/actions";
import { ChoreFields } from "../lar/chore-fields";
import { deleteReminder, updateReminder } from "../lembretes/actions";
import { ReminderFields } from "../lembretes/fields";
import { ChoreWays, ProposalWays, ReminderDone } from "./ways";

export const metadata: Metadata = { title: "Pendências · My Brain" };

/** What has been standing for too long, or waits for an answer. Nothing here is late in red: each thing has its ways out. */
export default async function PendingPage() {
  const session = await requireSession();
  const { timezone: tz } = session;
  const [{ chores, reminders, proposals, count }, members, owners] = await Promise.all([readPending(session), readMembers(session.supabase), readOwners(session.supabase)]);
  const today = houseToday();
  const now = new Date().toISOString();
  const day = (at: string) => dayText(localParts(at, tz).date);

  return (
    <Page>
      <div className="flex flex-col gap-1">
        <PageHead title="Pendências" back={<BackLink href="/">Hoje</BackLink>} />
        <p className="text-muted">O que está parado há mais de 15 dias ou esperando uma resposta sua. Sai daqui quando você decide.</p>
      </div>

      {count === 0 ? (
        <Block>
          <Empty title="Nada parado.">Quando algo ficar mais de 15 dias sem solução, aparece aqui.</Empty>
        </Block>
      ) : null}

      {chores.length > 0 ? (
        <Block title="Tarefas paradas" count={counted(chores.length, "tarefa", "tarefas")}>
          <Rows>
            {chores.map((c) => (
              <Row key={c.chore_id} title={c.title} meta={`Parada desde ${dayText(c.next_due_on)} · ${everyText(c.every_days)}`}>
                <Ways>
                  <ChoreWays c={{ id: c.chore_id, title: c.title, every_days: c.every_days, next_due_on: c.next_due_on }} restart={addDays(today, c.every_days)} />
                  <EditDialog look="tonal" name={`Editar: ${c.title}`} title="Editar tarefa" action={updateChore} fields={<ChoreFields c={c} members={members} owner={owners.get(c.chore_id)} focus="every_days" />}>
                    Editar
                  </EditDialog>
                </Ways>
              </Row>
            ))}
          </Rows>
        </Block>
      ) : null}

      {reminders.length > 0 ? (
        <Block title="Lembretes antigos" count={counted(reminders.length, "lembrete", "lembretes")}>
          <Rows>
            {reminders.map((r) => (
              <Row
                key={r.id}
                title={r.title}
                meta={[`Era para ${day(r.due_at)}`, r.recurrence !== "none" && RECURRENCES[r.recurrence as keyof typeof RECURRENCES], r.visibility === "household" && "Nosso"].filter(Boolean).join(" · ")}
              >
                <Ways>
                  <ReminderDone id={r.id} title={r.title} />
                  <EditDialog look="tonal" name={`Adiar: ${r.title}`} title="Adiar lembrete" action={updateReminder} fields={<ReminderFields r={r} tz={tz} focus="date" />}>
                    Adiar
                  </EditDialog>
                  <DeleteForm action={deleteReminder} id={r.id} />
                </Ways>
              </Row>
            ))}
          </Rows>
        </Block>
      ) : null}

      {proposals.length > 0 ? (
        <Block title="Esperando sua resposta" count={counted(proposals.length, "sugestão", "sugestões")}>
          <Rows>
            {proposals.map(({ id, payload, created_at, conversations: from }) => (
              <Row
                key={id}
                title={`Criar o lembrete “${payload.title}”?`}
                meta={[`Para ${day(payload.due_at)}, ${localParts(payload.due_at, tz).time}`, payload.due_at < now && "já passou", `sugerido em ${day(created_at)}`].filter(Boolean).join(" · ")}
              >
                <Ways>
                  <ProposalWays id={id} title={payload.title} />
                  {/* One of WhatsApp is not opened here. */}
                  {from?.channel === "app" ? (
                    <OpenTalk to="read" conversation={from.id} className={button.tonal}>
                      Ver a conversa
                    </OpenTalk>
                  ) : null}
                </Ways>
              </Row>
            ))}
          </Rows>
        </Block>
      ) : null}
    </Page>
  );
}

const Ways = ({ children }: { children: React.ReactNode }) => <div className="flex flex-wrap items-start gap-2 pt-1.5">{children}</div>;
