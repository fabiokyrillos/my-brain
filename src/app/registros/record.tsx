import Link from "next/link";
import { FILE_COLUMNS, type FileRow, openFiles } from "@/lib/entry-files";
import { FILES_PER_ENTRY, fileMeta, goesWith, storedKind } from "@/lib/files";
import { happened, said } from "@/lib/entries";
import { formatMoney } from "@/lib/finance";
import { monthHref } from "@/lib/money-views";
import type { Session } from "@/lib/session";
import { isId } from "@/lib/text";
import { formatDateTime, localParts, shortDay, todayLocal } from "@/lib/time";
import { AREAS, KINDS, type Kind, VISIBILITIES } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Badge } from "@/components/badge";
import { Block, Empty, Row, Rows } from "@/components/block";
import { pill } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { EditDialog } from "@/components/edit-dialog";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Picture } from "@/components/picture";
import { KIND_ICONS, PHOTO_STAND } from "@/components/stand";
import { deleteEntry, removeAttachment, updateEntry } from "./actions";
import { AddFiles } from "./add-files";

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
  entry_people: { people: { id: string; name: string } | null }[];
  attachments: FileRow[];
};

async function read({ supabase: db, userId }: Session, id: string) {
  if (!isId(id)) return null;
  const [{ data, error }, { data: reminders }, { data: transactions }] = await Promise.all([
    db
      .from("entries")
      .select(`id, owner_id, visibility, occurred_at, created_at, source, kind, area, summary, raw_text, entry_people(people(id, name)), attachments(${FILE_COLUMNS})`)
      .eq("id", id)
      .order("created_at", { referencedTable: "attachments" })
      .maybeSingle(),
    db.from("reminders").select("id, title, due_at, done_at").eq("entry_id", id).order("due_at"),
    db.from("transactions").select("id, description, amount, occurred_on").eq("entry_id", id).order("occurred_on"),
  ]);
  if (error) throw new Error("could not read the record");
  if (!data) return null;
  const entry = data as unknown as Entry;
  const [files, owner] = await Promise.all([openFiles(db, entry.attachments), entry.owner_id === userId ? null : db.from("members").select("display_name").eq("id", entry.owner_id).maybeSingle()]);
  return {
    entry,
    files,
    people: entry.entry_people.flatMap((p) => p.people ?? []).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    /** Null for the member's own. */
    by: owner && ((owner.data?.display_name as string | undefined) ?? "outra pessoa"),
    reminders: reminders ?? [],
    transactions: transactions ?? [],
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
  const { entry: e, files, people, by, reminders, transactions } = found;
  const today = todayLocal(tz);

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
              fields={<EntryFields e={e} tz={tz} people={people.map((p) => p.name)} />}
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
          <h1 className="whitespace-pre-line">{e.summary ?? e.raw_text}</h1>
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
              const pdf = storedKind(f.mime_type) === "pdf";
              const name = f.file_name ?? (pdf ? "PDF" : "Foto");
              return (
                <Row
                  key={f.id}
                  href={f.url ?? undefined}
                  out
                  picture={pdf ? <PdfTile /> : <Picture src={f.thumb} stand={PHOTO_STAND} on="surface" className="size-12 rounded-field" />}
                  title={<span className="block truncate">{name}</span>}
                  meta={fileMeta(f)}
                  trail={
                    <div className="relative z-1">
                      <DeleteForm action={removeAttachment} id={f.id} bin={`Excluir o anexo ${name}`} confirmLabel="Excluir anexo" also="O arquivo não volta." />
                    </div>
                  }
                />
              );
            })}
          </Rows>
        ) : null}
        <AddFiles entryId={e.id} count={files.length} />
      </Block>

      {reminders.length + transactions.length > 0 ? (
        <Block title="Ligado a este registro">
          <Rows>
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

const PdfTile = () => (
  <span aria-hidden className="flex size-12 flex-col items-center justify-center rounded-field bg-white">
    <Icon name="pdf" size={20} />
    <span className="text-nav leading-none">PDF</span>
  </span>
);

function EntryFields({ e, tz, people }: { e: Entry; tz: string; people: string[] }) {
  const local = localParts(e.occurred_at, tz);
  return (
    <>
      <input type="hidden" name="id" value={e.id} />
      <Field label="Resumo">
        <textarea name="summary" defaultValue={e.summary ?? ""} rows={2} className={inputClass} />
      </Field>
      <div className={pairClass}>
        <Field label="Tipo">
          <Select name="kind" options={KINDS} value={e.kind} />
        </Field>
        <Field label="Área">
          <Select name="area" options={AREAS} value={e.area} empty="Sem área" />
        </Field>
        <Field label="Quando">
          <input type="datetime-local" name="occurred_at" defaultValue={`${local.date}T${local.time}`} className={inputClass} />
        </Field>
        <Field label="De quem">
          <Select name="visibility" options={VISIBILITIES} value={e.visibility} />
        </Field>
      </div>
      <Field label="Pessoas (separadas por vírgula)">
        <input name="people" defaultValue={people.join(", ")} className={inputClass} />
      </Field>
    </>
  );
}
