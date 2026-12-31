"use client";

import { making } from "@/components/delete-form";
import { Field, Select, inputClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { type Company, NAME_MAX, type WorkPerson } from "@/lib/work";
import { addPerson, keepCompany, removeCompany } from "../actions";

export function CompanyFields({ company: c }: { company?: Company }) {
  return (
    <>
      {c ? <input type="hidden" name="id" value={c.id} /> : null}
      <Field label="Nome da empresa">
        <input data-focus name="name" required maxLength={NAME_MAX} autoComplete="off" defaultValue={c?.name} className={inputClass} />
      </Field>
      <Field label="Outros nomes (separados por vírgula, opcional)">
        <input name="aliases" autoComplete="off" defaultValue={c?.aliases.join(", ")} aria-describedby="outros-nomes" className={inputClass} />
      </Field>
      <p id="outros-nomes" className="text-meta text-muted">
        Como você também a chama, para o assistente reconhecer.
      </p>
    </>
  );
}

const make = making(keepCompany, removeCompany);
export const NewCompany = () => (
  <NoticeForm action={make} submit={<SubmitButton className="self-end">Criar</SubmitButton>}>
    <CompanyFields />
  </NoticeForm>
);

const Relation = ({ value }: { value?: string | null }) => (
  <Field label="O que é na empresa (opcional)">
    <input name="relation" maxLength={80} autoComplete="off" placeholder="gerente" defaultValue={value ?? ""} className={inputClass} />
  </Field>
);

export const NewPerson = ({ company }: { company: string }) => (
  <NoticeForm action={addPerson} said="Pessoa adicionada." submit={<SubmitButton className="self-end">Adicionar</SubmitButton>}>
    <input type="hidden" name="company_id" value={company} />
    <Field label="Nome">
      <input data-focus name="name" required maxLength={NAME_MAX} autoComplete="off" className={inputClass} />
    </Field>
    <Relation />
  </NoticeForm>
);

export const PersonFields = ({ person: p, companies }: { person: WorkPerson; companies: Record<string, string> }) => (
  <>
    <input type="hidden" name="id" value={p.id} />
    <Field label="Nome">
      <input data-focus name="name" required maxLength={NAME_MAX} autoComplete="off" defaultValue={p.name} className={inputClass} />
    </Field>
    <Relation value={p.relation} />
    <Field label="Empresa">
      <Select name="company_id" options={companies} value={p.company_id} empty="Nenhuma" />
    </Field>
  </>
);
