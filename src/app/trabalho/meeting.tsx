import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { Block, Empty, Row, Rows } from "@/components/block";
import { pill } from "@/components/button";
import { Columns } from "@/components/columns";
import { DeleteForm } from "@/components/delete-form";
import { EditDialog } from "@/components/edit-dialog";
import { Field, Select, inputClass, lineClass } from "@/components/fields";
import { Icon } from "@/components/icons";
import { Page, PageHead } from "@/components/page";
import { Opener } from "@/components/sheet";
import { Surface } from "@/components/surface";
import { StayTick } from "@/components/tick";
import { happened, said } from "@/lib/entries";
import type { Session } from "@/lib/session";
import { counted, isId } from "@/lib/text";
import { localMinute, localParts, shortDay, todayLocal } from "@/lib/time";
import { type Item, type ItemKind, type WorkPerson, isDemand, itemTitle, meetingParts, personLabel, readCompanies, readItems, workHref } from "@/lib/work";
import { removeItem, removeMeeting, updateItem, updateMeeting } from "./actions";
import { EditItem, NewItem } from "./item-fields";
import { Due } from "./rows";

type Row = { id: string; summary: string | null; raw_text: string; occurred_at: string; created_at: string; source: string; company_id: string | null; companies: { name: string } | null; entry_people: { people: WorkPerson | null }[] };

async function read({ supabase: db }: Session, id: string) {
  if (!isId(id)) return null;
  const [{ data, error }, items, companies, meetings] = await Promise.all([
    db.from("entries").select("id, summary, raw_text, occurred_at, created_at, source, company_id, companies(name), entry_people(people(id, name, relation, company_id))").eq("id", id).eq("kind", "meeting").maybeSingle(),
    readItems(db, { meeting: id, limit: 200 }),
    readCompanies(db),
    readItems(db, { kind: "meeting", limit: 50 }),
  ]);
  if (error) throw new Error("could not read the meeting");
  if (!data) return null;
  const meeting = data as unknown as Row;
  return {
    meeting,
    items: items.filter((i) => i.id !== id),
    companies,
    meetings,
    people: meeting.entry_people.flatMap((p) => p.people ?? []).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
  };
}

/** One meeting: what was asked, promised and decided in it, and the whole of what the member said of it. */
export async function Meeting({ session, id }: { session: Session; id: string }) {
  const { timezone: tz } = session;
  const today = todayLocal(tz);
  const found = await read(session, id);
  const back = <BackLink href={found ? workHref({ company: found.meeting.company_id, view: "reunioes" }) : workHref({ view: "reunioes" })}>Trabalho</BackLink>;
  if (!found) {
    return (
      <Page>
        <PageHead title="Reunião" back={back} />
        <Empty>Essa reunião não existe mais.</Empty>
      </Page>
    );
  }
  const { meeting: m, items, companies, meetings, people } = found;
  const title = itemTitle(m);
  const day = (at: string) => shortDay(localParts(at, tz).date, today.slice(0, 4));
  const names = Object.fromEntries([...meetings, ...(meetings.some((x) => x.id === id) ? [] : [m])].map((x) => [x.id, `${day(x.occurred_at)} · ${itemTitle(x).slice(0, 60)}`]));

  const row = (i: Item) => (
    <Row
      key={i.id}
      lead={isDemand(i.kind) ? <StayTick kind="demand" id={i.id} title={itemTitle(i)} done={i.done_at !== null} /> : <Icon name={i.kind === "decision" ? "check" : "entries"} className="text-muted" />}
      href={`/registros?id=${i.id}`}
      title={itemTitle(i)}
      quiet={i.done_at !== null}
      meta={i.kind === "request" ? i.asker : null}
      trail={i.done_at ? <span className="text-label font-normal text-muted">feita</span> : i.due_on ? <Due due={i.due_on} today={today} /> : null}
      alike="whole"
      edit={{
        name: `Editar: ${itemTitle(i)}`,
        title: "Editar",
        action: updateItem,
        fields: <EditItem id={i.id} meeting={id} meetings={names} item={{ kind: i.kind as ItemKind, summary: itemTitle(i), asker: i.asker ?? "", due: i.due_on ?? "", done: i.done_at !== null }} />,
        remove: { action: removeItem, id: i.id },
      }}
    />
  );
  const add = { label: "Adicionar", title: "Adicionar à reunião", look: "tonal", dock: null, form: <NewItem meeting={id} /> } as const;

  return (
    <Page>
      <PageHead
        title={title}
        back={back}
        edit={
          <EditDialog
            look="edit"
            dock="more"
            name="Editar a reunião"
            title="Editar reunião"
            action={updateMeeting}
            fields={
              <>
                <input type="hidden" name="id" value={id} />
                <Field label="Título (opcional)">
                  <textarea name="summary" defaultValue={m.summary ?? ""} rows={2} maxLength={300} className={inputClass} />
                </Field>
                <Field label="Empresa">
                  <Select name="company_id" options={Object.fromEntries(companies.map((c) => [c.id, c.name]))} value={m.company_id} empty="Sem empresa" />
                </Field>
                <Field label="Quando">
                  <input type="datetime-local" name="occurred_at" required defaultValue={localMinute(m.occurred_at, tz)} className={lineClass} />
                </Field>
                <Field label="Quem estava (separado por vírgula)">
                  <input name="people" defaultValue={people.map((p) => p.name).join(", ")} autoComplete="off" className={inputClass} />
                </Field>
              </>
            }
          />
        }
        under={
          <div className="flex flex-col gap-3 desk:pt-2">
            <p className="text-label font-normal text-muted wrap-anywhere">{[m.companies?.name ?? "Sem empresa", happened(m.occurred_at, tz, today)].join(" · ")}</p>
            {people.length > 0 ? (
              <ul aria-label="Quem estava" className="flex flex-wrap gap-2">
                {people.map((p) => (
                  <li key={p.id} className="max-w-full">
                    <Link href={`/registros?person=${p.id}`} className={`${pill(false)} max-w-full shrink! wrap-anywhere`}>
                      {personLabel({ ...p, company_id: null }, companies)}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        }
      />
      <Columns
        wide="left"
        left={
          <>
            {meetingParts(items).map((part, i) => (
              <Block key={part.name} title={part.name} count={String(part.items.length)} opens={i === 0 ? add : undefined}>
                <Rows>{part.items.map(row)}</Rows>
              </Block>
            ))}
            {items.length === 0 ? (
              <Empty title="Nada separado desta reunião." opens={{ ...add, look: "main", dock: null }}>
                O que pediram, o que você prometeu e o que ficou decidido aparecem aqui.
              </Empty>
            ) : null}
          </>
        }
        right={
          <>
            <Surface as="section" on="paper" className="flex flex-col gap-3">
              <h2 className="text-label">Como você contou</h2>
              <p className="whitespace-pre-wrap wrap-anywhere">{m.raw_text}</p>
              <p className="text-meta text-muted">Você contou {said(m.source, m.created_at, tz, today)}</p>
            </Surface>
            <Opener menu look="tonal" dock="more" label="Excluir reunião">
                {items.length > 0 ? (
                  <>
                    <p className="text-muted">{counted(items.length, "coisa saiu", "coisas saíram")} desta reunião. O que você quer excluir?</p>
                    <DeleteForm action={removeMeeting.bind(null, false)} id={id} label="Só a reunião" also="O que saiu dela fica no trabalho e em Registros." />
                    <DeleteForm action={removeMeeting.bind(null, true)} id={id} label="Tudo" also="Também o que saiu dela, com os arquivos." />
                  </>
                ) : (
                  <DeleteForm action={removeMeeting.bind(null, false)} id={id} label="Excluir reunião" />
                )}
            </Opener>
          </>
        }
      />
    </Page>
  );
}
