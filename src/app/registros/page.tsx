import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { peopleOf } from "@/lib/entries";
import { readStart } from "@/lib/expiries";
import { isMember, requireSession } from "@/lib/session";
import { rows } from "@/lib/house";
import { isId } from "@/lib/text";
import { localMinute } from "@/lib/time";
import { AREAS, AREA_KEYS, KINDS, KIND_KEYS, oneOf } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { ClearLink } from "@/components/clear-link";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { LiveForm, LiveSearch, Results, SearchBar } from "@/components/live-form";
import { Page, PageHead } from "@/components/page";
import { readCompanies } from "@/lib/work";
import { AreaChips } from "./area-chips";
import { Beside, NEW } from "./beside";
import { First } from "./first";
import { type Asked, List, type Mark, howMany, readList } from "./list";
import { NewEntry } from "./new-entry";
import { Record as OneRecord } from "./record";

export const metadata: Metadata = { title: "Registros · My Brain" };

/** With this many records or fewer, all of them are seen at once, and their areas are no help. */
const FEW = 12;

type Search = Promise<Record<string, string | string[] | undefined>>;

/** "Mais antigos" keeps the last record of the page before: `<instant>~<id>`. */
function markIn(value: string): Mark | null {
  const [at, id] = value.split("~");
  return /^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:\d{2})$/.test(at) && isId(id ?? "") ? { at, id } : null;
}

export default async function EntriesPage({ searchParams }: { searchParams: Search }) {
  const session = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const known = await rows<{ id: string; name: string }>(session.supabase.from("people").select("id, name, entry_people!inner()").limit(1000), "people");
  const people = peopleOf(known);
  const person = people.find((p) => p.ids.includes(param("person"))) ?? null;
  const asked: Asked = {
    q: param("q"),
    from: param("from"),
    to: param("to"),
    area: oneOf(AREA_KEYS, param("area")),
    kind: oneOf(KIND_KEYS, param("kind")),
    // One that is not there any more finds nothing, and not everything.
    people: person?.ids ?? (isId(param("person")) ? [param("person")] : null),
    before: param("q") ? null : markIn(param("ate")),
  };
  const { q, from, to, area, kind } = asked;
  const open = param("id") || null;
  const member = await isMember();
  /** The form of a new record, in the place of one that is open. */
  const writing = member && !open && param("novo") !== "";
  /** What it was opened for, which the address keeps with everything else. */
  const novo = writing ? param("novo") : "";

  const filters = Object.entries({ q, from, to, area: area ?? "", kind: kind ?? "", person: asked.people?.[0] ?? "" });
  /** The list with something changed: "" takes it away. Another area, or another record, starts at its first page. */
  const href = (change: Record<string, string>) => {
    const next = new URLSearchParams(Object.entries({ ...Object.fromEntries(filters), ...change }).filter(([, v]) => v));
    return next.size > 0 ? `/registros?${next}` : "/registros";
  };
  const keep = { id: open ?? "", novo };
  const ate = asked.before ? param("ate") : "";
  if (person && param("person") !== person.ids[0]) redirect(href({ ate, ...keep }));

  const [read, start, companies] = await Promise.all([readList(session, asked), readStart(session.supabase, novo), writing ? readCompanies(session.supabase) : []]);
  const inFilter = [from, to, kind, asked.people].filter(Boolean).length;
  const filtered = inFilter > 0 || area !== null;
  const none = !q && !filtered && read.many === 0;
  // The one in use is there even when the other filters leave nothing in it.
  const areas = area && !read.areas.some((a) => a.area === area) ? [...read.areas, { area, count: 0 }] : read.areas;
  const write = href({ ate, novo: "1" });

  const list = (
    <>
      {none ? (
        <First write={member ? write : null} />
      ) : (
        <LiveSearch>
          <LiveForm path="/registros" className="flex min-w-0 flex-col gap-3">
            {open ? <input type="hidden" name="id" value={open} /> : null}
            {writing ? <input type="hidden" name="novo" value={novo} /> : null}
            {area ? <input type="hidden" name="area" value={area} /> : null}
            <SearchBar value={q} label="Buscar nos registros" inside="Buscar nos registros" words="Buscar nos registros" docks={!open && !writing} active={inFilter}>
              <div className={pairClass}>
                <Field label="De">
                  <input type="date" name="from" defaultValue={from} className={inputClass} />
                </Field>
                <Field label="Até">
                  <input type="date" name="to" defaultValue={to} className={inputClass} />
                </Field>
                <Field label="Tipo">
                  <Select live name="kind" options={KINDS} value={kind} empty="Todos os tipos" />
                </Field>
                <Field label="Pessoa">
                  <Select live name="person" options={Object.fromEntries(people.map((p) => [p.ids[0], p.name]))} value={asked.people?.[0] ?? null} empty="Todas as pessoas" />
                </Field>
              </div>
              <div>
                <ClearLink href={href({ from: "", to: "", kind: "", person: "", ...keep })} />
              </div>
            </SearchBar>
            {q || filtered || read.many > FEW ? (
              <AreaChips
                chips={[
                  { href: href({ area: "", ...keep }), label: "Tudo", active: !area, count: q ? undefined : read.many },
                  ...areas.map((a) => ({ href: href({ area: a.area, ...keep }), label: AREAS[a.area], active: a.area === area, count: q ? undefined : a.count })),
                ]}
              />
            ) : null}
            {q || filtered ? <p className="text-label text-muted empty:hidden">{howMany(read, asked, person?.name ?? null)}</p> : null}
          </LiveForm>
          <Results className="flex min-w-0 flex-col gap-section">
            <List session={session} read={read} asked={asked} open={open} filtered={filtered} href={href} />
          </Results>
        </LiveSearch>
      )}
    </>
  );

  return (
    <Page act={none || writing ? undefined : { label: "Guardar", href: write, scroll: false, mark: { "data-new": "" }, desk: Boolean(open) }}>
      <div className={open || writing ? "wide:contents narrow:hidden" : "contents"}>
        <PageHead title="Registros" back={<BackLink phone href="/mais">Conta</BackLink>} />
      </div>
      <Beside
        open={open ?? (writing ? NEW : null)}
        list={list}
        record={open ? <OneRecord session={session} id={open} list={href({ ate }).split("?")[1] ?? ""} /> : writing ? <NewEntry key={novo} list={href({ ate })} start={start} companies={Object.fromEntries(companies.filter((c) => !c.ended_on).map((c) => [c.id, c.name]))} now={localMinute(new Date(), session.timezone)} /> : null}
      />
    </Page>
  );
}
