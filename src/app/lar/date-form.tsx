"use client";

import { making } from "@/components/delete-form";
import type { Edit } from "@/components/edit-dialog";
import { CheckField, Field, Select, inputClass, pairClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import type { HouseDate } from "@/lib/house";
import { DATE_KINDS } from "@/lib/vocab";
import { deleteDate, writeDate } from "./actions";

const YEARLY = { "1": "Todo ano", "0": "Uma vez" };

/** What a press on a date opens: its fields, how a save is undone, and how it is deleted. */
export const dateEdit = (d: HouseDate): Edit => ({
  title: "Editar data",
  action: writeDate,
  fields: <DateFields d={d} />,
  before: {
    id: d.date_id,
    title: d.title,
    event_date: d.event_date,
    is_yearly: d.is_yearly ? "1" : "0",
    kind: d.kind,
    notify_days_before: String(d.notify_days_before),
    year_known: d.year_known ? "1" : "",
  },
  remove: { action: deleteDate, id: d.date_id },
});

const make = making(writeDate, deleteDate);

export function NewDate() {
  return (
    <NoticeForm action={make} submit={<SubmitButton className="self-end">Criar</SubmitButton>}>
      <DateFields />
    </NoticeForm>
  );
}

/** "O ano está certo" is only for a date that comes back every year: another choice in "Repete" hides it. */
function DateFields({ d }: { d?: HouseDate }) {
  return (
    <div className="group flex flex-col gap-3">
      <input type="hidden" name="id" value={d?.date_id ?? ""} />
      <Field label="Título">
        <input name="title" defaultValue={d?.title} required maxLength={120} className={inputClass} />
      </Field>
      <div className={pairClass}>
        <Field label="Data">
          <input type="date" name="event_date" defaultValue={d?.event_date} required className={inputClass} />
        </Field>
        <Field label="Repete">
          <Select name="is_yearly" options={YEARLY} value={d?.is_yearly === false ? "0" : "1"} />
        </Field>
        <Field label="Tipo">
          <Select name="kind" options={DATE_KINDS} value={d?.kind ?? "birthday"} />
        </Field>
        <Field label="Avisar quantos dias antes">
          <input type="number" name="notify_days_before" defaultValue={d?.notify_days_before ?? 7} required min={0} max={60} className={inputClass} />
        </Field>
      </div>
      <div className="group-has-[option[value='0']:checked]:hidden">
        <CheckField name="year_known" defaultChecked={d?.year_known}>
          O ano está certo
          <span className="block text-meta text-muted">Com ele o app diz a idade ou quantos anos faz.</span>
        </CheckField>
      </div>
    </div>
  );
}
