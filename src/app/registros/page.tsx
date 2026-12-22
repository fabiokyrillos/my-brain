import { BackLink } from "@/components/back-link";
import { Block, Empty, Row, Rows } from "@/components/block";
import type { Metadata } from "next";
import { escapeLike } from "@/lib/finance";
import { requireSession } from "@/lib/session";
import { addDays, formatDateTime, isDate, localParts, startOfDay } from "@/lib/time";
import { AREAS, AREA_KEYS, KINDS, KIND_KEYS, VISIBILITIES, oneOf } from "@/lib/vocab";
import { Page, PageHead } from "@/components/page";
import { ClearLink } from "@/components/clear-link";
import { Fold } from "@/components/disclosure";
import { LiveForm, LiveSearch, Results, SearchField } from "@/components/live-form";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { deleteEntry, updateEntry } from "./actions";

export const metadata: Metadata = { title: "Registros · My Brain" };

type Entry = {
  id: string;
  owner_id: string;
  visibility: string;
  occurred_at: string;
  kind: string;
  area: string | null;
  summary: string | null;
  raw_text: string;
};

const COLUMNS = "id, owner_id, visibility, occurred_at, kind, area, summary, raw_text";
const SHOWN = 50;

type Search = Promise<Record<string, string | string[] | undefined>>;

export default async function EntriesPage({ searchParams }: { searchParams: Search }) {
  const session = await requireSession();
  const { supabase: db, timezone: tz } = session;
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const id = param("id");
  const q = param("q");
  const from = param("from");
  const to = param("to");
  const area = oneOf(AREA_KEYS, param("area"));
  const kind = oneOf(KIND_KEYS, param("kind"));

  const since = isDate(from) ? startOfDay(from, tz).toISOString() : null;
  const before = isDate(to) ? startOfDay(addDays(to, 1), tz).toISOString() : null;
  const read = id
    ? db.from("entries").select(COLUMNS).eq("id", id)
    : db.rpc("search_entries", { p_query: q || null, p_from: since, p_to: before, p_area: area, p_kind: kind, p_limit: SHOWN });
  // `search_entries` finds whole words. While one is being typed, the entries that hold its letters come after those.
  const holding = () => {
    const part = JSON.stringify(`%${escapeLike(q)}%`);
    let query = db.from("entries").select(COLUMNS).or(`summary.ilike.${part},raw_text.ilike.${part}`);
    if (since) query = query.gte("occurred_at", since);
    if (before) query = query.lt("occurred_at", before);
    if (area) query = query.eq("area", area);
    if (kind) query = query.eq("kind", kind);
    return query.order("occurred_at", { ascending: false }).limit(SHOWN);
  };
  const [{ data: found }, { data: held }, { data: members }] = await Promise.all([
    read,
    q && !id ? holding() : { data: [] },
    db.from("members").select("id, display_name"),
  ]);
  const byWord = (found ?? []) as Entry[];
  const entries = [...byWord, ...((held ?? []) as Entry[]).filter((e) => !byWord.some((w) => w.id === e.id))].slice(0, SHOWN);
  const ids = entries.map((e) => e.id);
  const { data: links } = ids.length ? await db.from("entry_people").select("entry_id, people(name)").in("entry_id", ids) : { data: [] };
  const peopleOf = new Map<string, string[]>();
  for (const l of (links ?? []) as unknown as Array<{ entry_id: string; people: { name: string } | null }>) {
    if (l.people) peopleOf.set(l.entry_id, [...(peopleOf.get(l.entry_id) ?? []), l.people.name]);
  }
  const memberName = new Map((members ?? []).map((m) => [m.id as string, m.display_name as string]));

  const filters = [from, to, area, kind].filter(Boolean).length;

  return (
    <Page>
      <PageHead title="Registros" back={<BackLink href="/mais" className="lg:hidden">Conta e mais</BackLink>} />

      <LiveSearch>
        <LiveForm path="/registros" className="flex flex-col gap-1">
          <SearchField name="q" value={q} label="Buscar nos registros" />
          <Fold label={filters > 0 ? `Filtrar (${filters})` : "Filtrar"}>
            <div className="flex flex-col gap-3 rounded-block bg-surface p-4">
              <div className={pairClass}>
                <Field label="De">
                  <input type="date" name="from" defaultValue={from} className={inputClass} />
                </Field>
                <Field label="Até">
                  <input type="date" name="to" defaultValue={to} className={inputClass} />
                </Field>
                <Field label="Área">
                  <Select live name="area" options={AREAS} value={area} empty="Todas as áreas" />
                </Field>
                <Field label="Tipo">
                  <Select live name="kind" options={KINDS} value={kind} empty="Todos os tipos" />
                </Field>
              </div>
              <div>
                <ClearLink href="/registros" />
              </div>
            </div>
          </Fold>
        </LiveForm>
        {id ? <BackLink href="/registros">Todos os registros</BackLink> : null}

        <Results>
          <Block>
            {entries.length === 0 ? (
              <Empty>
                {q || filters > 0 || id ? "Nenhum registro encontrado. Tente outras palavras ou limpe os filtros." : "Nenhum registro ainda. O que você escrever na conversa, em Hoje, fica guardado aqui."}
              </Empty>
            ) : null}
            <Rows>
              {entries.map((e) => {
                const mine = e.owner_id === session.userId;
                return (
                  <Row
                    key={e.id}
                    title={e.summary ?? e.raw_text.slice(0, 140)}
                    meta={[
                      formatDateTime(e.occurred_at, tz),
                      KINDS[e.kind as keyof typeof KINDS] ?? e.kind,
                      e.area ? (AREAS[e.area as keyof typeof AREAS] ?? e.area) : null,
                      e.visibility === "household" ? "Nosso" : null,
                      mine ? null : `por ${memberName.get(e.owner_id) ?? "outra pessoa"}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    edit={{
                      look: "line",
                      name: `Editar: ${e.summary ?? e.raw_text.slice(0, 140)}`,
                      open: Boolean(id),
                      title: "Editar registro",
                      action: updateEntry,
                      about: (
                        <div>
                          <h3>Original</h3>
                          <p className="whitespace-pre-wrap wrap-anywhere">{e.raw_text}</p>
                        </div>
                      ),
                      fields: <EntryFields e={e} tz={tz} people={peopleOf.get(e.id) ?? []} />,
                      remove: { action: deleteEntry, id: e.id },
                    }}
                  />
                );
              })}
            </Rows>
          </Block>
        </Results>
      </LiveSearch>
    </Page>
  );
}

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
