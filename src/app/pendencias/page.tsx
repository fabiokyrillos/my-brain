import type { Metadata } from "next";
import { dayText, everyText, houseToday, readMembers, readOwners } from "@/lib/house";
import { lateTone } from "@/lib/late";
import { readPending } from "@/lib/pending";
import { momentWords, wholeMoment } from "@/lib/reminder-days";
import { isMember, requireSession } from "@/lib/session";
import { addDays, daysBetween, localParts, todayLocal } from "@/lib/time";
import { RECURRENCES, type Recurrence, visibilityOf } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Ours } from "@/components/badge";
import { Block, Empty, Lateness, Row, Rows } from "@/components/block";
import { Columns } from "@/components/columns";
import { DeleteForm } from "@/components/delete-form";
import { EditDialog } from "@/components/edit-dialog";
import { Page, PageHead } from "@/components/page";
import { PutOff } from "@/components/put-off";
import { Opener } from "@/components/sheet";
import { choreEdit } from "../lar/chore-fields";
import { ChoreFields } from "../lar/chore-form";
import { reminderEdit } from "../lembretes/fields";
import { removeReminder } from "../lembretes/remove";
import { ChoreDone, ChoreWays, ProposalDone, ProposalWays, ReminderDone } from "./ways";

export const metadata: Metadata = { title: "Pendências · My Brain" };

/** What waits for an answer, or has been standing for too long. Each thing has one button, and its other ways out behind "⋯". */
export default async function PendingPage() {
  const session = await requireSession();
  const { timezone: tz } = session;
  const [{ chores, reminders, proposals, count, at }, members, owners, member] = await Promise.all([readPending(session), readMembers(session.supabase), readOwners(session.supabase), isMember()]);
  const today = houseToday();
  const own = todayLocal(tz);
  const day = (moment: string) => dayText(localParts(moment, tz).date);

  const waiting =
    proposals.length > 0 ? (
      <Block key="proposals" title="Esperando sua resposta" count={proposals.length}>
        <Rows>
          {proposals.map(({ id, payload: p, created_at, conversations: from }) => {
            const passed = Date.parse(p.due_at) < at;
            return (
              <Row
                key={id}
                title={<Title>{p.title}</Title>}
                meta={
                  <>
                    {passed ? <Lateness tone="warning">Era para {momentWords(p.due_at, tz, at)}, já passou</Lateness> : `Lembrete para ${momentWords(p.due_at, tz, at)}`}
                    <span className="sr-only"> ({wholeMoment(p.due_at, tz)})</span>
                  </>
                }
                control={
                  <ProposalDone
                    id={id}
                    title={p.title}
                    again={passed && member ? { tz, begun: { title: p.title, notes: p.notes ?? null, time: localParts(p.due_at, tz).time, recurrence: p.recurrence ?? "none", visibility: visibilityOf(p.visibility) } } : null}
                  />
                }
                menu={{
                  ...ways(p.title),
                  form: (
                    <>
                      <p className="text-meta text-muted">Sugerido em {day(created_at).replace(/\.$/, "")}.</p>
                      {/* One of WhatsApp is not opened here. */}
                      <ProposalWays id={id} title={p.title} conversation={from?.channel === "app" ? from.id : null} />
                    </>
                  ),
                }}
              />
            );
          })}
        </Rows>
      </Block>
    ) : null;

  const still =
    chores.length > 0 ? (
      <Block key="chores" title="Tarefas paradas" count={chores.length}>
        <Rows>
          {chores.map((c) => (
            <Row
              key={c.chore_id}
              title={<Title>{c.title}</Title>}
              meta={
                <>
                  <Lateness tone={lateTone(-c.days_until)}>Parada desde {dayText(c.next_due_on)}</Lateness> · {everyText(c.every_days)}
                </>
              }
              control={<ChoreDone id={c.chore_id} title={c.title} />}
              menu={{
                ...ways(c.title),
                form: (
                  <>
                    <ChoreWays c={{ id: c.chore_id, title: c.title, every_days: c.every_days, next_due_on: c.next_due_on }} restart={addDays(today, c.every_days)} />
                    <PutOff words kind="chore" id={c.chore_id} title={c.title} today={today} />
                    <EditDialog look="tonal" name={`Editar: ${c.title}`} {...choreEdit(c, members, owners.get(c.chore_id))} remove={undefined} fields={<ChoreFields c={c} members={members} owner={owners.get(c.chore_id)} focus="every_days" />}>
                      Editar
                    </EditDialog>
                  </>
                ),
              }}
            />
          ))}
        </Rows>
      </Block>
    ) : null;

  const old =
    reminders.length > 0 ? (
      <Block key="reminders" id="lembretes-antigos" title="Lembretes antigos" count={reminders.length}>
        <Rows>
          {reminders.map((r) => (
            <Row
              key={r.id}
              title={<Title>{r.title}</Title>}
              meta={
                <>
                  <Lateness tone={lateTone(daysBetween(localParts(r.due_at, tz).date, own))}>Era para {day(r.due_at)}</Lateness>
                  {r.recurrence === "none" ? null : ` · ${RECURRENCES[r.recurrence as Recurrence].toLowerCase()}`}
                </>
              }
              trail={r.visibility === "household" ? <Ours /> : null}
              control={<ReminderDone id={r.id} title={r.title} />}
              menu={{
                ...ways(r.title),
                form: (
                  <>
                    {/* One that repeats is not put off: its day is changed in it. */}
                    {r.recurrence === "none" ? <PutOff words kind="reminder" id={r.id} title={r.title} today={own} time={localParts(r.due_at, tz).time} /> : null}
                    <EditDialog look="tonal" name={`Editar: ${r.title}`} {...reminderEdit(r, tz, "date")} remove={undefined}>
                      Editar
                    </EditDialog>
                    <DeleteForm action={removeReminder} id={r.id} />
                  </>
                ),
              }}
            />
          ))}
        </Rows>
      </Block>
    ) : null;

  const [left, right] = waiting ? [waiting, still || old ? [still, old] : null] : still ? [still, old] : [old, null];
  return (
    <Page>
      <PageHead title="Pendências" back={<BackLink href="/">Hoje</BackLink>} trailing={count > 0} />
      {count === 0 ? (
        <Block>
          <Empty title="Nada parado.">{ABOUT}</Empty>
        </Block>
      ) : (
        <>
          <Opener menu phone look="more" dock="more" label="O que aparece aqui">
            <p>{ABOUT}</p>
          </Opener>
          <Columns left={left} right={right} />
        </>
      )}
    </Page>
  );
}

const ABOUT = "O que está parado há mais de 15 dias ou esperando uma resposta sua. Sai daqui quando você decide.";
const ways = (title: string) => ({ label: `Mais opções: ${title}`, title });
const Title = ({ children }: { children: string }) => <span className="line-clamp-2 font-semibold">{children}</span>;
