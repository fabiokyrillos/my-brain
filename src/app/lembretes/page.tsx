import type { Metadata } from "next";
import { requireSession } from "@/lib/session";
import { formatDateTime, localParts } from "@/lib/time";
import { RECURRENCES, VISIBILITIES } from "@/lib/vocab";
import { Nav } from "@/components/nav";
import { ConfirmButton } from "@/components/confirm-button";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { completeReminder } from "../actions";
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
  const [{ data: open }, { data: done }] = await Promise.all([
    db.from("reminders").select(COLUMNS).is("done_at", null).order("due_at").limit(100),
    db.from("reminders").select(COLUMNS).not("done_at", "is", null).order("done_at", { ascending: false }).limit(30),
  ]);
  const now = new Date().getTime();

  return (
    <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
      <Nav />
      <h1 className="text-2xl font-semibold">Lembretes</h1>

      {(open ?? []).length === 0 ? <p className="text-neutral-500">Nenhum lembrete em aberto.</p> : null}

      <ul className="flex flex-col gap-2">
        {((open ?? []) as Reminder[]).map((r) => {
          const local = localParts(r.due_at, tz);
          return (
            <li key={r.id} className="rounded-lg border border-neutral-200">
              <div className="flex items-start justify-between gap-3 px-3 py-2">
                <div className="flex flex-col">
                  <span>{r.title}</span>
                  <span className={`text-xs ${Date.parse(r.due_at) < now ? "text-red-700" : "text-neutral-500"}`}>
                    {formatDateTime(r.due_at, tz)}
                    {r.recurrence !== "none" ? ` · ${RECURRENCES[r.recurrence as keyof typeof RECURRENCES]}` : ""}
                    {r.visibility === "household" ? " · Nosso" : ""}
                  </span>
                </div>
                <form action={completeReminder}>
                  <input type="hidden" name="id" value={r.id} />
                  <SubmitButton className="rounded-md border border-neutral-300 px-3 py-1 text-sm">Concluir</SubmitButton>
                </form>
              </div>
              <details className="border-t border-neutral-200">
                <summary className="cursor-pointer px-3 py-1.5 text-sm text-neutral-600">Editar</summary>
                <div className="flex flex-col gap-3 px-3 pb-3">
                  {/* "Concluir" moves a recurring reminder's date: the key brings the new one into the form. */}
                  <form key={r.due_at} action={updateReminder} className="flex flex-col gap-2">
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
                    <SubmitButton className="self-end rounded-md bg-neutral-900 px-4 py-1.5 text-white">Salvar</SubmitButton>
                  </form>
                  <form action={deleteReminder} className="self-start">
                    <input type="hidden" name="id" value={r.id} />
                    <ConfirmButton />
                  </form>
                </div>
              </details>
            </li>
          );
        })}
      </ul>

      {(done ?? []).length > 0 ? (
        <details className="rounded-lg border border-neutral-200">
          <summary className="cursor-pointer px-3 py-2 text-neutral-600">Concluídos</summary>
          <ul className="flex flex-col gap-2 px-3 pb-3">
            {((done ?? []) as Reminder[]).map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-neutral-500 line-through">
                  {r.title} · {formatDateTime(r.due_at, tz)}
                </span>
                <div className="flex shrink-0 gap-2">
                  <form action={reopenReminder}>
                    <input type="hidden" name="id" value={r.id} />
                    <SubmitButton className="underline">Reabrir</SubmitButton>
                  </form>
                  <form action={deleteReminder}>
                    <input type="hidden" name="id" value={r.id} />
                    <ConfirmButton confirmLabel="Excluir mesmo?" />
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </main>
  );
}
