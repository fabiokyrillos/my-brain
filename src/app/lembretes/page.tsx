import type { Metadata } from "next";
import { rows } from "@/lib/house";
import { isMember, requireSession } from "@/lib/session";
import { REMINDER, type Reminder, isOld, openReminders } from "@/lib/pending";
import { EXAMPLE } from "@/lib/talk";
import { formatDateTime } from "@/lib/time";
import { RECURRENCES } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Block, Empty, Late, Row, Rows, WaysBack } from "@/components/block";
import { ButtonIcon, button } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/fold";
import { NoticeForm } from "@/components/notice-form";
import { Page, PageHead } from "@/components/page";
import { OpenTalk } from "@/components/shell";
import { SubmitButton } from "@/components/submit-button";
import { Tick } from "@/components/tick";
import { createReminder, deleteReminder, reopenReminder, updateReminder } from "./actions";
import { ReminderFields } from "./fields";

export const metadata: Metadata = { title: "Lembretes · My Brain" };

export default async function RemindersPage() {
  const { supabase: db, timezone: tz } = await requireSession();
  const [all, done] = await Promise.all([
    openReminders(db),
    rows<Reminder>(db.from("reminders").select(REMINDER).not("done_at", "is", null).order("done_at", { ascending: false }).limit(30), "done reminders"),
  ]);
  const now = new Date().getTime();
  const old = all.filter((r) => isOld(r, tz));
  const open = all.filter((r) => !old.includes(r));

  const line = (r: Reminder) => {
    const words = [formatDateTime(r.due_at, tz), r.recurrence !== "none" ? RECURRENCES[r.recurrence as keyof typeof RECURRENCES] : null, r.visibility === "household" ? "Nosso" : null]
      .filter(Boolean)
      .join(" · ");
    return (
      <Row
        key={r.id}
        id={`lembrete-${r.id}`}
        lead={<Tick kind="reminder" id={r.id} title={r.title} />}
        title={r.title}
        meta={Date.parse(r.due_at) < now && !old.includes(r) ? <Late>{words}</Late> : words}
        edit={{
          name: `Editar: ${r.title}`,
          title: "Editar lembrete",
          action: updateReminder,
          fields: <ReminderFields r={r} tz={tz} />,
          remove: { action: deleteReminder, id: r.id },
        }}
      />
    );
  };

  const opens = (await isMember())
    ? {
        label: "Novo lembrete",
        form: (
          <NoticeForm action={createReminder} submit={<SubmitButton className="self-end">Criar</SubmitButton>}>
            <ReminderFields tz={tz} />
          </NoticeForm>
        ),
      }
    : undefined;

  return (
    <Page>
      <PageHead title="Lembretes" back={<BackLink href="/mais" className="lg:hidden">Conta e mais</BackLink>} />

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
