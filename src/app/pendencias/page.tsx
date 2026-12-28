import type { Metadata } from "next";
import { dayText, everyText, houseToday, readMembers, readOwners } from "@/lib/house";
import { lateTone } from "@/lib/late";
import { readPending } from "@/lib/pending";
import { requireSession } from "@/lib/session";
import { counted } from "@/lib/text";
import { addDays, daysBetween, localParts, todayLocal } from "@/lib/time";
import { RECURRENCES } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Block, Empty, Lateness, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { EditDialog } from "@/components/edit-dialog";
import { Page, PageHead } from "@/components/page";
import { PutOff } from "@/components/put-off";
import { OpenTalk } from "@/components/shell";
import { choreEdit } from "../lar/chore-fields";
import { ChoreFields } from "../lar/chore-form";
import { deleteReminder } from "../lembretes/actions";
import { reminderEdit } from "../lembretes/fields";
import { ChoreWays, ProposalWays, ReminderDone } from "./ways";

export const metadata: Metadata = { title: "Pendências · My Brain" };

/** What has been standing for too long, or waits for an answer. Each thing has its ways out. */
export default async function PendingPage() {
  const session = await requireSession();
  const { timezone: tz } = session;
  const [{ chores, reminders, proposals, count }, members, owners] = await Promise.all([readPending(session), readMembers(session.supabase), readOwners(session.supabase)]);
  const today = houseToday();
  const now = new Date().toISOString();
  const own = todayLocal(tz);
  const day = (at: string) => dayText(localParts(at, tz).date);

  return (
    <Page>
      <PageHead
        title="Pendências"
        back={<BackLink href="/">Hoje</BackLink>}
        under={<p className="pt-1 text-muted">O que está parado há mais de 15 dias ou esperando uma resposta sua. Sai daqui quando você decide.</p>}
      />

      {count === 0 ? (
        <Block>
          <Empty title="Nada parado.">Quando algo ficar mais de 15 dias sem solução, aparece aqui.</Empty>
        </Block>
      ) : null}

      {chores.length > 0 ? (
        <Block title="Tarefas paradas" count={counted(chores.length, "tarefa", "tarefas")}>
          <Rows>
            {chores.map((c) => (
              <Row key={c.chore_id} title={c.title} meta={<><Lateness tone={lateTone(-c.days_until)}>Parada desde {dayText(c.next_due_on)}</Lateness> · {everyText(c.every_days)}</>}>
                <Ways>
                  <ChoreWays c={{ id: c.chore_id, title: c.title, every_days: c.every_days, next_due_on: c.next_due_on }} restart={addDays(today, c.every_days)} />
                  <PutOff words kind="chore" id={c.chore_id} title={c.title} today={today} />
                  <EditDialog look="tonal" name={`Editar: ${c.title}`} {...choreEdit(c, members, owners.get(c.chore_id))} remove={undefined} fields={<ChoreFields c={c} members={members} owner={owners.get(c.chore_id)} focus="every_days" />}>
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
                meta={
                  <>
                    <Lateness tone={lateTone(daysBetween(localParts(r.due_at, tz).date, own))}>Era para {day(r.due_at)}</Lateness>
                    {[r.recurrence !== "none" && RECURRENCES[r.recurrence as keyof typeof RECURRENCES], r.visibility === "household" && "Nosso"].filter(Boolean).map((words) => ` · ${words}`)}
                  </>
                }
              >
                <Ways>
                  <ReminderDone id={r.id} title={r.title} />
                  {/* One that repeats is not put off: its day is changed in it. */}
                  {r.recurrence === "none" ? <PutOff words kind="reminder" id={r.id} title={r.title} today={own} time={localParts(r.due_at, tz).time} /> : null}
                  <EditDialog look="tonal" name={`Editar: ${r.title}`} {...reminderEdit(r, tz, "date")} remove={undefined}>
                    Editar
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
