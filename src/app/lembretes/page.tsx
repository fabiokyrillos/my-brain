import Link from "next/link";
import type { Metadata } from "next";
import { rows } from "@/lib/house";
import { requireSession } from "@/lib/session";
import { formatDateTime, localParts } from "@/lib/time";
import { RECURRENCES, VISIBILITIES } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Block, Late, Row, Rows } from "@/components/block";
import { ButtonIcon, button } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/disclosure";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { Page, PageHead } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { Tick } from "@/components/tick";
import { deleteReminder, reopenReminder, updateReminder } from "./actions";

export const metadata: Metadata = { title: "Lembretes · My Brain" };

type Reminder = {
  id: string;
  title: string;
  notes: string | null;
  due_at: string;
  recurrence: string;
  visibility: string;
  done_at: string | null;
};

const COLUMNS = "id, title, notes, due_at, recurrence, visibility, done_at";

export default async function RemindersPage() {
  const { supabase: db, timezone: tz } = await requireSession();
  const [open, done] = await Promise.all([
    rows<Reminder>(db.from("reminders").select(COLUMNS).is("done_at", null).order("due_at").limit(100), "open reminders"),
    rows<Reminder>(db.from("reminders").select(COLUMNS).not("done_at", "is", null).order("done_at", { ascending: false }).limit(30), "done reminders"),
  ]);
  const now = new Date().getTime();

  return (
    <Page>
      <PageHead title="Lembretes" back={<BackLink href="/mais" className="lg:hidden">Mais</BackLink>} />

      {open.length === 0 ? (
        <Block>
          <div className="flex flex-col items-start gap-4">
            <p>Nenhum lembrete em aberto.</p>
            <p className="text-muted">
              Lembretes nascem na conversa. Escreva do seu jeito, por exemplo: “me lembra de ligar para o dentista amanhã às 9h”.
            </p>
            <Link href="/?escrever=1" className={button.primary}>
              <ButtonIcon name="plus" />
              Pedir um lembrete
            </Link>
          </div>
        </Block>
      ) : (
        <Block title="Em aberto">
          <Rows>
            {open.map((r) => {
              const words = [formatDateTime(r.due_at, tz), r.recurrence !== "none" ? RECURRENCES[r.recurrence as keyof typeof RECURRENCES] : null, r.visibility === "household" ? "Nosso" : null]
                .filter(Boolean)
                .join(" · ");
              return (
                <Row
                  key={r.id}
                  lead={<Tick kind="reminder" id={r.id} title={r.title} />}
                  title={r.title}
                  meta={Date.parse(r.due_at) < now ? <Late>{words}</Late> : words}
                  opens={{ look: "edit", label: `Editar: ${r.title}`, form: <EditReminder r={r} tz={tz} /> }}
                />
              );
            })}
          </Rows>
        </Block>
      )}

      {done.length > 0 ? (
        <Block>
          <Fold label="Ver concluídos">
            <ul className="divide-y divide-line">
              {done.map((r) => (
                <li key={r.id} className="flex flex-col gap-1 py-2">
                  <span className="text-muted line-through decoration-1 wrap-anywhere">
                    {r.title}
                    <span className="inline-block w-full text-meta">{formatDateTime(r.due_at, tz)}</span>
                  </span>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <NoticeForm action={reopenReminder} submit={<SubmitButton kind="text">Reabrir</SubmitButton>}>
                      <input type="hidden" name="id" value={r.id} />
                    </NoticeForm>
                    <DeleteForm action={deleteReminder} id={r.id} confirmLabel="Excluir mesmo?" />
                  </div>
                </li>
              ))}
            </ul>
          </Fold>
        </Block>
      ) : null}
    </Page>
  );
}

function EditReminder({ r, tz }: { r: Reminder; tz: string }) {
  const local = localParts(r.due_at, tz);
  return (
    <div className="flex flex-col gap-4">
      {/* A Tick moves a recurring reminder's date: the key brings the new one into the form. */}
      <NoticeForm key={r.due_at} action={updateReminder} submit={<SubmitButton className="self-end">Salvar</SubmitButton>}>
        <input type="hidden" name="id" value={r.id} />
        <Field label="Título">
          <input name="title" defaultValue={r.title} required className={inputClass} />
        </Field>
        <Field label="Notas">
          <textarea name="notes" defaultValue={r.notes ?? ""} rows={2} className={inputClass} />
        </Field>
        <div className={pairClass}>
          <Field label="Data">
            <input type="date" name="date" defaultValue={local.date} required className={inputClass} />
          </Field>
          <Field label="Hora">
            <input type="time" name="time" defaultValue={local.time} className={inputClass} />
          </Field>
          <Field label="Repetição">
            <Select name="recurrence" options={RECURRENCES} value={r.recurrence} />
          </Field>
          <Field label="De quem">
            <Select name="visibility" options={VISIBILITIES} value={r.visibility} />
          </Field>
        </div>
      </NoticeForm>
      <DeleteForm action={deleteReminder} id={r.id} />
    </div>
  );
}
