import Link from "next/link";
import { FILE_COLUMNS, type FileRow as Attached, openFiles } from "@/lib/entry-files";
import { FILES_PER_ENTRY, goesWith, storedKind } from "@/lib/files";
import { happened, said } from "@/lib/entries";
import { type Expiry, type Purchase, fullDay, readExpiries, stateTitle, warningWords } from "@/lib/expiries";
import { formatMoney, monthRange } from "@/lib/finance";
import { listHref, monthHref } from "@/lib/money-views";
import type { Session } from "@/lib/session";
import { rows } from "@/lib/house";
import { isId } from "@/lib/text";
import { formatDateTime, localMinute, shortDay, todayLocal } from "@/lib/time";
import { AREAS, KINDS, type Kind, VISIBILITIES } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Badge } from "@/components/badge";
import { Block, Empty, Row, Rows, Warned } from "@/components/block";
import { pill } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { EditDialog } from "@/components/edit-dialog";
import { Field, inputClass } from "@/components/fields";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { KIND_ICONS } from "@/components/stand";
import { deleteEntry, removeAttachment, updateEntry } from "./actions";
import { AboutFields } from "./about-fields";
import { AddFiles } from "./add-files";
import { FileRow } from "./file-row";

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
};

async function read({ supabase: db, userId }: Session, id: string) {
  if (!isId(id)) return null;
  const [{ data, error }, reminders, transactions] = await Promise.all([
    db
      .from("entries")
      .select(`id, owner_id, visibility, occurred_at, created_at, source, kind, area, summary, raw_text, expires_on, warn_days, purchase:transactions!entries_transaction_id_fkey(id, description, occurred_on), entry_people(people(id, name)), attachments(${FILE_COLUMNS})`)
      .eq("id", id)
      .order("created_at", { referencedTable: "attachments" })
      .maybeSingle(),
    rows<{ id: string; title: string; due_at: string; done_at: string | null }>(db.from("reminders").select("id, title, due_at, done_at").eq("entry_id", id).order("due_at"), "reminders of a record"),
    rows<{ id: string; description: string; amount: number; occurred_on: string }>(db.from("transactions").select("id, description, amount, occurred_on").eq("entry_id", id).order("occurred_on"), "transactions of a record"),
  ]);
  if (error) throw new Error("could not read the record");
  if (!data) return null;
  const entry = data as unknown as Entry;
  const [files, owner, [expiry]] = await Promise.all([
    openFiles(db, entry.attachments),
    entry.owner_id === userId ? null : db.from("members").select("display_name").eq("id", entry.owner_id).maybeSingle(),
    readExpiries(db, { of: entry.expires_on ? [id] : [] }),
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
  };
}

/** One record, to read: what it is, when, with whom, the person's own words, its files and what came from it. `list`: the query of the list it was opened from. */
export async function Record({ session, id, list }: { session: Session; id: string; list: string }) {
  const { timezone: tz } = session;
  const up = list ? `/registros?${list}` : "/registros";
  // Beside the list there is no way back to it, only a way to have it alone again.
  const back = (
    <BackLink href={up} stay className="wide:hidden">
      Registros
    </BackLink>
  );
  const close = (
    <Link href={up} scroll={false} aria-label="Fechar o registro" title="Fechar o registro" className="relative -mr-2 grid size-11 shrink-0 place-items-center rounded-full narrow:hidden">
      <Icon name="close" />
      <LinkPending />
    </Link>
  );
  const found = await read(session, id);
  if (!found) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <div className="flex justify-end narrow:hidden">{close}</div>
        <Empty>Esse registro não existe mais.</Empty>
      </div>
    );
  }
  const { entry: e, files, expiry, people, by, reminders, transactions } = found;
  const today = todayLocal(tz);
  const names = people.map((p) => p.name);

  return (
    <article className="flex min-w-0 flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          {back}
          <div className="flex items-center gap-2 wide:grow wide:justify-end">
            <EditDialog
              look="button"
              title="Editar registro"
              action={updateEntry}
              fields={<EntryFields e={e} tz={tz} people={names} />}
              remove={{ action: deleteEntry.bind(null, list), id: e.id, also: goesWith(files.length) }}
            >
              Editar
            </EditDialog>
            {close}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="grid size-10 shrink-0 place-items-center rounded-field bg-surface">
            <Icon name={KIND_ICONS[e.kind]} />
          </span>
          <p className="min-w-0 flex-1 basis-32 text-label">{[KINDS[e.kind], e.area && AREAS[e.area]].filter(Boolean).join(" · ")}</p>
          <div className="ml-auto flex flex-col items-end gap-0.5">
            <Badge look="card">{VISIBILITIES[e.visibility]}</Badge>
            {by ? <span className="text-meta text-muted">por {by}</span> : null}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="whitespace-pre-line">{e.summary ?? e.raw_text.trim()}</h1>
          <p className="text-muted">{happened(e.occurred_at, tz)}</p>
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
      </div>

      {expiry ? (
        <Block>
          <div className="relative flex min-w-0 flex-col items-start wrap-anywhere">
            <h2 className="sr-only">Vencimento</h2>
            <p className="font-semibold">{expiry.state === "later" ? stateTitle(expiry) : <Warned>{stateTitle(expiry)}</Warned>}</p>
            {expiry.state === "later" ? null : (
              <p className="text-meta text-muted">
                {fullDay(expiry.expires_on)} · {warningWords(expiry.warn_days)}
              </p>
            )}
            <EditDialog look="link" title="Editar registro" action={updateEntry} fields={<EntryFields e={e} tz={tz} people={names} toExpiry />}>
              Mudar a data
            </EditDialog>
          </div>
        </Block>
      ) : null}

      {e.summary ? (
        <section className="flex flex-col gap-2">
          <h2>Como {by ? `${by} escreveu` : "você escreveu"}</h2>
          <div className="flex flex-col gap-3 rounded-card bg-note p-4">
            <p className="whitespace-pre-wrap wrap-anywhere">{e.raw_text}</p>
            <p className="text-meta text-muted">{said(e.source, e.created_at, tz, today)}</p>
          </div>
        </section>
      ) : null}

      <Block title="Anexos" count={files.length > 0 ? `${files.length} de ${FILES_PER_ENTRY}` : undefined}>
        {files.length > 0 ? (
          <Rows>
            {files.map((f) => {
              const name = f.file_name ?? (storedKind(f.mime_type) === "pdf" ? "PDF" : "Foto");
              return (
                <FileRow
                  key={f.id}
                  name={name}
                  type={f.mime_type}
                  size={f.size_bytes}
                  thumb={f.thumb}
                  href={f.url ?? undefined}
                  trail={<DeleteForm action={removeAttachment} id={f.id} bin={`Excluir o anexo ${name}`} confirmLabel="Excluir anexo" also="O arquivo não volta." />}
                />
              );
            })}
          </Rows>
        ) : null}
        <AddFiles entryId={e.id} count={files.length} />
      </Block>

      {e.purchase || reminders.length + transactions.length > 0 ? (
        <Block title="Ligado a este registro">
          <Rows>
            {e.purchase ? (
              <Row
                lead={<Icon name="money" />}
                href={listHref(monthRange(e.purchase.occurred_on.slice(0, 7)), { description: e.purchase.description })}
                title={e.purchase.description}
                meta={`Da compra · ${shortDay(e.purchase.occurred_on, today.slice(0, 4))}`}
                trail={<Icon name="right" size={18} className="text-muted" />}
              />
            ) : null}
            {reminders.map((r) => (
              <Row key={r.id} lead={<Icon name="clock" />} href={`/lembretes#lembrete-${r.id}`} title={r.title} meta={["Lembrete", formatDateTime(r.due_at, tz), r.done_at && "concluído"].filter(Boolean).join(" · ")} trail={<Icon name="right" size={18} className="text-muted" />} />
            ))}
            {transactions.map((t) => (
              <Row
                key={t.id}
                lead={<Icon name="money" />}
                href={monthHref(t.occurred_on.slice(0, 7), { q: t.description })}
                title={t.description}
                meta={["Lançamento", formatMoney(Number(t.amount)), shortDay(t.occurred_on, today.slice(0, 4))].join(" · ")}
                trail={<Icon name="right" size={18} className="text-muted" />}
              />
            ))}
          </Rows>
        </Block>
      ) : null}
    </article>
  );
}

/** `toExpiry`: the focus starts on the day it expires. */
function EntryFields({ e, tz, people, toExpiry }: { e: Entry; tz: string; people: string[]; toExpiry?: boolean }) {
  return (
    <>
      <input type="hidden" name="id" value={e.id} />
      <Field label="Resumo">
        <textarea name="summary" defaultValue={e.summary ?? ""} rows={2} className={inputClass} />
      </Field>
      <AboutFields kind={e.kind} area={e.area} at={localMinute(e.occurred_at, tz)} visibility={e.visibility} expires={e.expires_on} warn={e.warn_days} people={people} focus={toExpiry} />
    </>
  );
}
