import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { Empty, Row, Rows } from "@/components/block";
import { EditDialog } from "@/components/edit-dialog";
import { Page, PageHead } from "@/components/page";
import { Opener } from "@/components/sheet";
import { Surface } from "@/components/surface";
import { requireSession } from "@/lib/session";
import { shortDay, todayLocal } from "@/lib/time";
import { type Company, WORK, type WorkPerson, losesName, readCompanies, readWorkPeople } from "@/lib/work";
import { recordsOf } from "@/lib/work-writes";
import { endCompany, keepCompany, removeCompany, updatePerson } from "../actions";
import { CompanyFields, NewCompany, NewPerson, PersonFields } from "./company-forms";

export const metadata: Metadata = { title: "Empresas · My Brain" };

/** The companies that the member works for, or worked: what each is also called, and its people. */
export default async function CompaniesPage() {
  const { supabase: db, timezone } = await requireSession();
  const [companies, people] = await Promise.all([readCompanies(db), readWorkPeople(db)]);
  const counts = await Promise.all(companies.map((c) => recordsOf(db, c.id)));
  const names = Object.fromEntries(companies.map((c) => [c.id, c.name]));
  const today = todayLocal(timezone);
  const create = { label: "Nova empresa", form: <NewCompany /> };

  return (
    <Page>
      <PageHead title="Empresas" back={<BackLink href={WORK}>Trabalho</BackLink>} />
      {companies.length > 0 ? (
        <>
          <Opener dock="main" label={create.label}>
            {create.form}
          </Opener>
          <div className="grid grid-cols-1 items-start gap-4 wide:grid-cols-2">
            {companies.map((c, i) => (
              <CompanyCard key={c.id} company={c} records={counts[i]} people={people.filter((p) => p.company_id === c.id)} names={names} today={today} />
            ))}
          </div>
        </>
      ) : (
        <Empty whole title="Nenhuma empresa ainda." opens={create}>
          Crie aqui, ou conte na conversa: “a Marina é minha gerente na Náutica”.
        </Empty>
      )}
      <p className="text-meta text-muted">Só você vê o que é de trabalho.</p>
    </Page>
  );
}

function CompanyCard({ company: c, records, people, names, today }: { company: Company; records: number | null; people: WorkPerson[]; names: Record<string, string>; today: string }) {
  return (
    <Surface as="section" className="flex min-w-0 flex-col gap-1">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 pt-1.5 wrap-anywhere">
          <h2 tabIndex={-1}>{c.name}</h2>
          <p className="text-meta text-muted">{c.aliases.length > 0 ? `Também chamada de: ${c.aliases.join(", ")}` : "Sem outro nome"}</p>
          {c.ended_on ? <p className="text-meta text-muted">Você não trabalha mais aqui desde {shortDay(c.ended_on, today.slice(0, 4))}.</p> : null}
        </div>
        <div className="-mr-2 shrink-0">
          <EditDialog
            look="edit"
            name={`Editar: ${c.name}`}
            title="Editar empresa"
            action={keepCompany}
            fields={<CompanyFields company={c} />}
            before={{ id: c.id, name: c.name, aliases: c.aliases.join(", ") }}
            turn={{
              action: endCompany,
              label: c.ended_on ? "Voltei a trabalhar aqui" : "Não trabalho mais aqui",
              said: c.ended_on ? "Empresa de volta." : "Empresa guardada em “Onde não trabalho mais”.",
              values: { id: c.id, ended: c.ended_on ? "" : "hoje" },
              back: { id: c.id, ended: c.ended_on ?? "" },
            }}
            remove={{ action: removeCompany, id: c.id, also: records === null ? "Os registros dela perdem o nome da empresa. Nenhum é apagado." : losesName(records), said: "Empresa excluída." }}
          />
        </div>
      </div>
      {people.length > 0 ? (
        <Rows label={`Pessoas de ${c.name}`}>
          {people.map((p) => (
            <Row
              key={p.id}
              title={p.name}
              trail={p.relation ? <span className="text-meta text-muted">{p.relation}</span> : null}
              edit={{
                look: "line",
                title: "Editar pessoa",
                action: updatePerson,
                fields: <PersonFields person={p} companies={names} />,
                before: { id: p.id, name: p.name, relation: p.relation ?? "", company_id: c.id },
                turn: { action: updatePerson, label: "Tirar da empresa", said: "Pessoa fora da empresa.", values: { id: p.id, company_id: "", relation: "" }, back: { id: p.id, company_id: c.id, relation: p.relation ?? "" } },
              }}
            />
          ))}
        </Rows>
      ) : null}
      <div className="flex pt-1">
        <Opener look="tonal" icon="plus" label="Adicionar pessoa" of={c.name}>
          <NewPerson company={c.id} />
        </Opener>
      </div>
    </Surface>
  );
}
