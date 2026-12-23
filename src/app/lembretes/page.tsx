import type { Metadata } from "next";
import { rows } from "@/lib/house";
import { requireSession } from "@/lib/session";
import { REMINDER, type Reminder, isOld, openReminders } from "@/lib/pending";
import { EXAMPLE } from "@/lib/talk";
import { formatDateTime } from "@/lib/time";
import { RECURRENCES } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Block, Late, Row, Rows } from "@/components/block";
import { ButtonIcon, button } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/disclosure";
import { NoticeForm } from "@/components/notice-form";
import { Page, PageHead } from "@/components/page";
import { OpenTalk } from "@/components/shell";
import { SubmitButton } from "@/components/submit-button";
import { Tick } from "@/components/tick";
import { deleteReminder, reopenReminder, updateReminder } from "./actions";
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

  return (
    <Page>
      <PageHead title="Lembretes" back={<BackLink href="/mais" className="lg:hidden">Conta e mais</BackLink>} />

      {open.length === 0 ? (
        <Block>
          <div className="flex flex-col items-start gap-4">
            <p>{old.length > 0 ? "Fora os antigos, nenhum lembrete em aberto." : "Nenhum lembrete em aberto."}</p>
            <p className="text-muted">
              Lembretes nascem na conversa. Escreva do seu jeito, por exemplo: “{EXAMPLE}”.
            </p>
            <OpenTalk to="write" text={EXAMPLE} className={button.primary}>
              <ButtonIcon name="plus" />
              Pedir um lembrete
            </OpenTalk>
          </div>
        </Block>
      ) : (
        <Block title="Em aberto">
          <Rows>{open.map(line)}</Rows>
        </Block>
      )}

      {done.length > 0 ? (
        <Block>
          <Fold label="Ver concluídos">
            <ul className="divide-y divide-line">
              {done.map((r) => (
                <li key={r.id} id={`lembrete-${r.id}`} className="flex flex-col gap-1 py-2">
                  <span className="text-muted line-through decoration-1 wrap-anywhere">
                    {r.title}
                    <span className="inline-block w-full text-meta">{formatDateTime(r.due_at, tz)}</span>
                  </span>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <NoticeForm action={reopenReminder} submit={<SubmitButton kind="text">Reabrir</SubmitButton>}>
                      <input type="hidden" name="id" value={r.id} />
                    </NoticeForm>
                    <DeleteForm action={deleteReminder} id={r.id} />
                  </div>
                </li>
              ))}
            </ul>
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
