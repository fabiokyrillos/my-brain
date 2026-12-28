import type { Metadata } from "next";
import { rows } from "@/lib/house";
import { lateWords, reminderLate } from "@/lib/late";
import { isMember, requireSession } from "@/lib/session";
import { REMINDER, type Reminder, isOld, openReminders } from "@/lib/pending";
import { EXAMPLE } from "@/lib/talk";
import { formatDateTime, localParts, todayLocal } from "@/lib/time";
import { RECURRENCES } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Block, Empty, Lateness, Row, Rows, WaysBack } from "@/components/block";
import { ButtonIcon, button } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/fold";
import { NoticeForm } from "@/components/notice-form";
import { Page, PageHead } from "@/components/page";
import { PutOff } from "@/components/put-off";
import { OpenTalk } from "@/components/shell";
import { SubmitButton } from "@/components/submit-button";
import { Tick } from "@/components/tick";
import { deleteReminder, reopenReminder } from "./actions";
import { reminderEdit } from "./fields";
import { NewReminder } from "./new-reminder";

export const metadata: Metadata = { title: "Lembretes · My Brain" };

export default async function RemindersPage() {
  const { supabase: db, timezone: tz } = await requireSession();
  const [all, done] = await Promise.all([
    openReminders(db),
    rows<Reminder>(db.from("reminders").select(REMINDER).not("done_at", "is", null).order("done_at", { ascending: false }).limit(30), "done reminders"),
  ]);
  const now = new Date().getTime();
  const today = todayLocal(tz);
  const old = all.filter((r) => isOld(r, tz));
  const open = all.filter((r) => !old.includes(r));

  const line = (r: Reminder) => {
    const at = localParts(r.due_at, tz);
    const { days, tone } = reminderLate({ ...at, due_at: r.due_at }, today, now);
    const more = [r.recurrence !== "none" ? RECURRENCES[r.recurrence as keyof typeof RECURRENCES] : null, r.visibility === "household" ? "Nosso" : null].filter(Boolean);
    return (
      <Row
        key={r.id}
        id={`lembrete-${r.id}`}
        lead={<Tick kind="reminder" id={r.id} title={r.title} />}
        title={r.title}
        meta={
          <>
            {formatDateTime(r.due_at, tz)}
            {tone === "quiet" ? null : <> · <Lateness tone={tone}>{days > 0 ? lateWords(days) : "já passou"}</Lateness></>}
            {more.map((words) => ` · ${words}`)}
          </>
        }
        control={r.recurrence === "none" && at.date <= today ? <PutOff kind="reminder" id={r.id} title={r.title} today={today} time={at.time} /> : null}
        edit={{ name: `Editar: ${r.title}`, ...reminderEdit(r, tz) }}
      />
    );
  };

  const opens = (await isMember())
    ? {
        label: "Novo lembrete",
        form: <NewReminder tz={tz} />,
      }
    : undefined;

  return (
    <Page>
      <PageHead title="Lembretes" back={<BackLink phone href="/mais">Conta e mais</BackLink>} />

      {open.length === 0 ? (
        <Block>
          <Empty
            title={old.length > 0 ? "Fora os antigos, nenhum lembrete em aberto." : "Nenhum lembrete em aberto."}
            opens={opens && { ...opens, look: "button" }}
            action={
              <OpenTalk to="write" text={EXAMPLE} className={button.primary}>
                <ButtonIcon name="plus" />
                Pedir um lembrete
              </OpenTalk>
            }
          >
            Crie um aqui ou peça na conversa, do seu jeito, por exemplo: “{EXAMPLE}”.
          </Empty>
        </Block>
      ) : (
        <Block title="Em aberto" opens={opens}>
          <Rows>{open.map(line)}</Rows>
        </Block>
      )}

      {done.length > 0 ? (
        <Block>
          <Fold label="Ver concluídos">
            <Rows>
              {done.map((r) => (
                <Row
                  key={r.id}
                  id={`lembrete-${r.id}`}
                  done
                  title={r.title}
                  meta={formatDateTime(r.due_at, tz)}
                  foot={
                    <WaysBack>
                      <NoticeForm action={reopenReminder} submit={<SubmitButton kind="tonal">Reabrir</SubmitButton>}>
                        <input type="hidden" name="id" value={r.id} />
                      </NoticeForm>
                      <DeleteForm action={deleteReminder} id={r.id} />
                    </WaysBack>
                  }
                />
              ))}
            </Rows>
          </Fold>
        </Block>
      ) : null}

      {old.length > 0 ? (
        <Block title="Antigos">
          <Rows>{old.map(line)}</Rows>
        </Block>
      ) : null}
    </Page>
  );
}
