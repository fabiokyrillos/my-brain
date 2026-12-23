import { BackLink } from "@/components/back-link";
import { Block, Empty, Row, Rows } from "@/components/block";
import type { Metadata } from "next";
import { escapeLike } from "@/lib/finance";
import { requireSession } from "@/lib/session";
import { isId } from "@/lib/text";
import { addDays, formatDateTime, isDate, startOfDay } from "@/lib/time";
import { AREAS, AREA_KEYS, KINDS, KIND_KEYS, oneOf } from "@/lib/vocab";
import { Record } from "./record";
import { Page, PageHead } from "@/components/page";
import { ClearLink } from "@/components/clear-link";
import { Fold } from "@/components/disclosure";
import { LiveForm, LiveSearch, Results, SearchField } from "@/components/live-form";
import { Field, Select, inputClass, pairClass } from "@/components/fields";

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
  const q = param("q");
  const from = param("from");
  const to = param("to");
  const area = oneOf(AREA_KEYS, param("area"));
  const kind = oneOf(KIND_KEYS, param("kind"));
  const person = isId(param("person")) ? param("person") : null;

  const list = new URLSearchParams(Object.entries({ q, from, to, area: area ?? "", kind: kind ?? "", person: person ?? "" }).filter(([, v]) => v));
  if (param("id")) {
    return (
      <Page>
        <Record session={session} id={param("id")} list={list.toString()} />
      </Page>
    );
  }

  const since = isDate(from) ? startOfDay(from, tz).toISOString() : null;
  const before = isDate(to) ? startOfDay(addDays(to, 1), tz).toISOString() : null;
  const read = db.rpc("search_entries", { p_query: q || null, p_from: since, p_to: before, p_area: area, p_kind: kind, p_person_id: person, p_limit: SHOWN });
  // `search_entries` finds whole words. While one is being typed, the entries that hold its letters come after those.
  const holding = () => {
    const part = JSON.stringify(`%${escapeLike(q)}%`);
    let query = db.from("entries").select(person ? `${COLUMNS}, entry_people!inner()` : COLUMNS).or(`summary.ilike.${part},raw_text.ilike.${part}`);
    if (since) query = query.gte("occurred_at", since);
    if (before) query = query.lt("occurred_at", before);
    if (area) query = query.eq("area", area);
    if (kind) query = query.eq("kind", kind);
    if (person) query = query.eq("entry_people.person_id", person);
    return query.order("occurred_at", { ascending: false }).limit(SHOWN);
  };
  const [{ data: found }, { data: held }, { data: members }] = await Promise.all([
    read,
    q ? holding() : { data: [] },
    db.from("members").select("id, display_name"),
  ]);
  const byWord = (found ?? []) as Entry[];
  const entries = [...byWord, ...((held ?? []) as unknown as Entry[]).filter((e) => !byWord.some((w) => w.id === e.id))].slice(0, SHOWN);
  const memberName = new Map((members ?? []).map((m) => [m.id as string, m.display_name as string]));

  const filters = [from, to, area, kind, person].filter(Boolean).length;

  return (
    <Page>
      <PageHead title="Registros" back={<BackLink href="/mais" className="lg:hidden">Conta e mais</BackLink>} />

      <LiveSearch>
        <LiveForm path="/registros" className="flex flex-col gap-1">
          {person ? <input type="hidden" name="person" value={person} /> : null}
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

        <Results>
          <Block>
            {entries.length === 0 ? (
              <Empty>
                {q || filters > 0 ? "Nenhum registro encontrado. Tente outras palavras ou limpe os filtros." : "Nenhum registro ainda. O que você escrever na conversa fica guardado aqui."}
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
                    href={`/registros?${new URLSearchParams([...list, ["id", e.id]])}`}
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
