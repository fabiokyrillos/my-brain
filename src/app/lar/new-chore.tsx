"use client";

import type { HouseMember } from "@/lib/house";
import { making } from "@/components/delete-form";
import { CheckField, Field, inputClass, pairClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { createChore, deleteChore } from "./actions";
import { WhoDoes } from "./chore-fields";

const make = making(createChore, deleteChore);

export function NewChore({ members }: { members: HouseMember[] }) {
  return (
    <NoticeForm action={make} submit={<SubmitButton className="self-end">Criar</SubmitButton>}>
      <Field label="Tarefa">
        <input data-focus name="title" required maxLength={120} className={inputClass} />
      </Field>
      <div className={pairClass}>
        <Field label="A cada quantos dias">
          <input type="number" name="every_days" required min={1} max={730} defaultValue={7} className={inputClass} />
        </Field>
        <WhoDoes members={members} />
      </div>
      <CheckField name="due_today" value="1">
        Vence hoje
      </CheckField>
    </NoticeForm>
  );
}
