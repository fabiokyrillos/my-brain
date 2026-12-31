"use client";

import { useState } from "react";
import { making } from "@/components/delete-form";
import { Field, Select, inputClass, lineClass, pairClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { KINDS } from "@/lib/vocab";
import { ITEM_KINDS, type ItemKind, NAME_MAX, isDemand, whatGoes } from "@/lib/work";
import { addItem, removeItem } from "./actions";

export const ITEM_OPTIONS = Object.fromEntries(ITEM_KINDS.map((k) => [k, KINDS[k]])) as Record<ItemKind, string>;

type Told = { kind: ItemKind; summary: string; asker: string; due: string; done: boolean };

/** One thing of a meeting: what it is, what was said, and, of what was asked or promised, who asked and until when. */
function ItemFields({ item: i }: { item: Told }) {
  const [kind, setKind] = useState(i.kind);
  const gone = whatGoes({ company: false, asker: Boolean(i.asker), meeting: false, due: Boolean(i.due), done: i.done }, { area: "work", kind, visibility: "private" });
  return (
    <>
      <Field label="O que foi">
        <textarea data-focus name="summary" required maxLength={300} rows={2} defaultValue={i.summary} className={inputClass} />
      </Field>
      <Field label="Tipo">
        <select name="kind" value={kind} onChange={(e) => setKind(e.target.value as ItemKind)} className={lineClass}>
          {ITEM_KINDS.map((k) => (
            <option key={k} value={k}>
              {ITEM_OPTIONS[k]}
            </option>
          ))}
        </select>
      </Field>
      <p role="status" className="text-meta text-warning empty:hidden">
        {gone}
      </p>
      {isDemand(kind) ? (
        <div className={pairClass}>
          <Field label="Quem pediu (opcional)">
            <input name="asker" maxLength={NAME_MAX} autoComplete="off" defaultValue={i.asker} className={inputClass} />
          </Field>
          <Field label="Até quando (opcional)">
            <input type="date" name="due_on" min="2000-01-01" max="2199-12-31" defaultValue={i.due} className={lineClass} />
          </Field>
        </div>
      ) : null}
    </>
  );
}

/** The fields of the dialog that edits one, with the meeting that it is of. */
export function EditItem({ id, item, meeting, meetings }: { id: string; item: Told; meeting: string; meetings: Record<string, string> }) {
  return (
    <>
      <input type="hidden" name="id" value={id} />
      <ItemFields item={item} />
      <Field label="Reunião">
        <Select name="meeting" options={meetings} value={meeting} empty="Nenhuma" />
      </Field>
    </>
  );
}

const make = making(addItem, removeItem);

export function NewItem({ meeting }: { meeting: string }) {
  return (
    <NoticeForm action={make} submit={<SubmitButton className="self-end">Adicionar</SubmitButton>}>
      <input type="hidden" name="meeting" value={meeting} />
      <ItemFields item={{ kind: "request", summary: "", asker: "", due: "", done: false }} />
    </NoticeForm>
  );
}
