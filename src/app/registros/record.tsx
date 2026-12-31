import Link from "next/link";
import { FILE_COLUMNS, type FileRow as Attached, openFiles } from "@/lib/entry-files";
import { type Began, happened, pageTitle, said } from "@/lib/entries";
import { type Expiry, type Purchase, WARN, fullDay, readExpiries, stateTitle, warningWords } from "@/lib/expiries";
import { goesWith } from "@/lib/files";
import { formatMoney, monthRange } from "@/lib/finance";
import { listHref, monthHref } from "@/lib/money-views";
import type { Session } from "@/lib/session";
import { rows } from "@/lib/house";
import { isId } from "@/lib/text";
import { formatDateTime, localMinute, shortDay, todayLocal } from "@/lib/time";
import { AREAS, KINDS, type Kind, VISIBILITIES } from "@/lib/vocab";
import { dueLong, isDemand, itemTitle, meetingHref, readCompanies } from "@/lib/work";
import { BackLink } from "@/components/back-link";
import { Block, Empty, Row, Rows, Warned } from "@/components/block";
import { pill } from "@/components/button";
import { EditDialog } from "@/components/edit-dialog";
import { IconButton } from "@/components/icon-button";
import { Icon } from "@/components/icons";
import { Surface } from "@/components/surface";
import { DoneButton } from "@/components/tick";
import { TopBar } from "@/components/top-bar";
import { WhoseField } from "@/components/whose-field";
import { EntryFields } from "./about-fields";
import { deleteEntry, updateEntry } from "./actions";
import { EntryFiles } from "./entry-files";

/** A title with more letters than this keeps the size of any other page. */
const LONG = 60;

type Entry = {
  id: string;
  owner_id: string;
  visibility: keyof typeof VISIBILITIES;
  occurred_at: string;
  created_at: string;
  source: string;
  kind: Kind;
  area: keyof typeof AREAS | null;
  summary: string | null;
  raw_text: string;
  expires_on: string | null;
  warn_days: number;
  /** The transaction that it is of, not one that came from it. */
  purchase: Purchase | null;
  entry_people: { people: { id: string; name: string } | null }[];
  attachments: Attached[];
  company_id: string | null;
  companies: { name: string } | null;
  asker: { name: string } | null;
  meeting_id: string | null;
  due_on: string | null;
  done_at: string | null;
};

async function read({ supabase: db, userId }: Session, id: string) {
  if (!isId(id)) return null;
  const [{ data, error }, reminders, transactions] = await Promise.all([
    db
      .from("entries")
      .select(`id, owner_id, visibility, occurred_at, created_at, source, kind, area, summary, raw_text, expires_on, warn_days, purchase:transactions!entries_transaction_id_fkey(id, description, occurred_on), entry_people(people(id, name)), attachments(${FILE_COLUMNS}), company_id, meeting_id, due_on, done_at, companies(name), asker:people!entries_asked_by(name)`)
      .eq("id", id)
      .order("created_at", { referencedTable: "attachments" })
      .maybeSingle(),
    rows<{ id: string; title: string; due_at: string; done_at: string | null }>(db.from("reminders").select("id, title, due_at, done_at").eq("entry_id", id).order("due_at"), "reminders of a record"),
    rows<{ id: string; description: string; amount: number; occurred_on: string }>(db.from("transactions").select("id, description, amount, occurred_on").eq("entry_id", id).order("occurred_on"), "transactions of a record"),
  ]);
  if (error) throw new Error("could not read the record");
  if (!data) return null;
  const entry = data as unknown as Entry;
  const mine = entry.owner_id === userId;
  const [files, owner, [expiry], companies, meeting] = await Promise.all([
    openFiles(db, entry.attachments),
    mine ? null : db.from("members").select("display_name").eq("id", entry.owner_id).maybeSingle(),
    readExpiries(db, { of: entry.expires_on ? [id] : [] }),
    mine ? readCompanies(db) : [],
    entry.meeting_id ? db.from("entries").select("id, summary, raw_text, occurred_at").eq("id", entry.meeting_id).maybeSingle() : null,
  ]);
  return {
    entry,
    files,
    /** Undefined for one that does not expire. */
    expiry: expiry as Expiry | undefined,
    people: entry.entry_people.flatMap((p) => p.people ?? []).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    /** Null for the member's own. */
    by: owner && ((owner.data?.display_name as string | undefined) ?? "outra pessoa"),
    reminders,
    transactions,
    /** What it may be of: those that ended are there only for what is of them. */
    companies: Object.fromEntries(companies.filter((c) => !c.ended_on || c.id === entry.company_id).map((c) => [c.id, c.name])),
    /** The one that it came out of. */
    meeting: (meeting?.data ?? null) as { id: string; summary: string | null; raw_text: string; occurred_at: string } | null,
  };
}

/** One record, to read: what it is, when, with whom, the person's own words, its files and what came from it. `list`: the query of the list it was opened from. */
export async function Record({ session, id, list }: { session: Session; id: string; list: string }) {
  const { timezone: tz } = session;
  const up = list ? `/registros?${list}` : "/registros";
  // Beside the list there is no way back to it, only a way to have it alone again.
  const back = (
    <BackLink href={up} stay>
      Registros
    </BackLink>
  );
  const close = (
    <IconButton href={up} scroll={false} name="Fechar o registro" title="Fechar o registro" icon="close" className="-mr-2 narrow:hidden" />
  );
  const found = await read(session, id);
  if (!found) {
    return (
      <div className="flex flex-col gap-4 phone:pt-(--top) phone:[--gap:1rem]">
        <TopBar narrow titled name="Registro" back={back} />
        <div className="flex justify-end narrow:hidden">{close}</div>
        <Empty>Esse registro não existe mais.</Empty>
      </div>
    );
  }
  const { entry: e, files, expiry, people, by, reminders, transactions, companies, meeting } = found;
  const today = todayLocal(tz);
  const title = pageTitle(e, tz, today);
  const at = localMinute(e.occurred_at, tz);
  const began: Began = { kind: "note", area: null, at, warn: WARN, companies };
  /** Any of "Mais detalhes" is not what a new one starts with. */
  const more = Boolean(e.summary || e.kind !== began.kind || e.area || e.expires_on || e.warn_days !== WARN || people.length > 0 || at.slice(0, 10) !== localMinute(e.created_at, tz).slice(0, 10));
  const fields = (toExpiry = false) => (
    <EntryFields
      id={e.id}
      whose={<WhoseField value={e.visibility} />}
      toExpiry={toExpiry}
      expires={e.expires_on}
      warn={e.warn_days}
      title={e.summary ?? ""}
      kind={e.kind}
      area={e.area}
      at={at}
      people={people.map((p) => p.name)}
      began={began}
      today={today}
      open={more && !toExpiry}
      visibility={e.visibility}
      work={{ company: e.company_id, asker: e.asker?.name ?? "", due: e.due_on, meeting: e.meeting_id !== null, done: e.done_at !== null, companies }}
    />
  );

  return (
    <article className="flex min-w-0 flex-col gap-section">
      <TopBar narrow titled name={title} back={back} />
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 phone:min-h-(--top)">
          <div className="flex items-center gap-2 desk:grow desk:justify-end">
            <EditDialog
              look="button"
              dock="phone"
              title="Editar registro"
              action={updateEntry}
              fields={fields()}
              remove={{ action: deleteEntry.bind(null, list), id: e.id, also: goesWith(files.length) }}
            >
              Editar
            </EditDialog>
            {close}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <h1 className={`whitespace-pre-line ${title.length > LONG ? "" : "text-figure-l"}`}>{title}</h1>
          <p className="text-label font-normal text-muted">{[KINDS[e.kind], e.area && AREAS[e.area], e.companies?.name, happened(e.occurred_at, tz, today), VISIBILITIES[e.visibility], by && `por ${by}`].filter(Boolean).join(" · ")}</p>
        </div>
        {people.length > 0 ? (
          <ul aria-label="Pessoas" className="flex flex-wrap gap-2">
            {people.map((p) => (
              <li key={p.id} className="max-w-full">
                <Link href={`/registros?person=${p.id}`} className={`${pill(false)} max-w-full shrink! wrap-anywhere`}>
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        {isDemand(e.kind) && !by ? (
          <div className="flex flex-col items-start gap-2">
            {e.asker || e.due_on ? <p className="first-letter:uppercase">{[e.asker && `${e.asker.name} pediu`, e.due_on && dueLong(e.due_on, today)].filter(Boolean).join(" · ")}</p> : null}
            {e.area === "work" || e.due_on || e.done_at ? <DoneButton kind="demand" id={e.id} title={title} done={e.done_at !== null} /> : null}
          </div>
        ) : null}
      </div>

      {expiry ? (
        <Surface as="section" className="relative flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 py-2.5!">
          <h2 className="sr-only">Vencimento</h2>
          <Icon name="bell" />
          <div className="min-w-0 flex-1 basis-40 wrap-anywhere">
            <p className="font-semibold">{expiry.state === "later" ? stateTitle(expiry) : <Warned>{stateTitle(expiry)}</Warned>}</p>
            <p className="text-meta text-muted first-letter:uppercase">{[expiry.state !== "later" && fullDay(expiry.expires_on), warningWords(expiry.warn_days)].filter(Boolean).join(" · ")}</p>
          </div>
          <EditDialog look="tonal" name="Mudar a data de vencimento" title="Editar registro" action={updateEntry} fields={fields(true)}>
            Mudar
          </EditDialog>
        </Surface>
      ) : null}

      <Surface as="section" on="paper" className="flex flex-col gap-3">
        <h2 className="sr-only">O texto</h2>
        <p className="whitespace-pre-wrap wrap-anywhere">{e.raw_text}</p>
        <p className="text-meta text-muted">
          Como {by ? `${by} escreveu` : "você escreveu"}, {said(e.source, e.created_at, tz, today)}
        </p>
      </Surface>

      <EntryFiles entryId={e.id} of={title} files={files} />

      {e.purchase || meeting || (e.kind === "meeting" && !by) || reminders.length + transactions.length > 0 ? (
        <Block title="Ligado a este registro">
          <Rows>
            {meeting ? <Row lead={<Icon name="work" />} href={meetingHref(meeting.id)} title={itemTitle(meeting)} meta={`Da reunião · ${happened(meeting.occurred_at, tz, today)}`} /> : null}
            {e.kind === "meeting" && !by ? <Row lead={<Icon name="work" />} href={meetingHref(e.id)} title="O que saiu desta reunião" meta="Pedidos, promessas e decisões, em Trabalho" /> : null}
            {e.purchase ? (
              <Row
                lead={<Icon name="money" />}
                href={listHref(monthRange(e.purchase.occurred_on.slice(0, 7)), { description: e.purchase.description })}
                title={e.purchase.description}
                meta={`Da compra · ${shortDay(e.purchase.occurred_on, today.slice(0, 4))}`}
              />
            ) : null}
            {reminders.map((r) => (
              <Row key={r.id} lead={<Icon name="clock" />} href={`/lembretes${r.done_at ? "?concluidos=1" : ""}#lembrete-${r.id}`} title={r.title} meta={["Lembrete", formatDateTime(r.due_at, tz), r.done_at && "concluído"].filter(Boolean).join(" · ")} />
            ))}
            {transactions.map((t) => (
              <Row
                key={t.id}
                lead={<Icon name="money" />}
                href={monthHref(t.occurred_on.slice(0, 7), { q: t.description })}
                title={t.description}
                meta={["Lançamento", formatMoney(Number(t.amount)), shortDay(t.occurred_on, today.slice(0, 4))].join(" · ")}
              />
            ))}
          </Rows>
        </Block>
      ) : null}
    </article>
  );
}
