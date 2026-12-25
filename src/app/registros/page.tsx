import Link from "next/link";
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
import { ButtonIcon, button } from "@/components/button";
import { ClearLink } from "@/components/clear-link";
import { Disclosure } from "@/components/disclosure";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { LiveForm, LiveSearch, Results, SearchField } from "@/components/live-form";
import { Page, PageHead } from "@/components/page";
import { Chips } from "@/components/tabs";
import { Beside, NEW } from "./beside";
import { First } from "./first";
import { type Asked, List, type Mark, howMany, readList } from "./list";
import { NewEntry } from "./new-entry";
import { Record as OneRecord } from "./record";

export const metadata: Metadata = { title: "Registros · My Brain" };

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

  const [read, start] = await Promise.all([readList(session, asked), readStart(session.supabase, novo)]);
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
            <div className="flex items-center gap-2">
              <SearchField name="q" value={q} label="Buscar nos registros" className="flex-1" />
              <Link href={write} scroll={false} data-new aria-label="Novo registro" className="relative grid size-12 shrink-0 place-items-center rounded-full bg-ink text-accent lg:hidden">
                <Icon name="plus" stroke={2.6} />
                <LinkPending />
              </Link>
            </div>
            <Chips
              ask
              label="Áreas"
              chips={[
                { href: href({ area: "", ...keep }), label: "Tudo", active: !area, count: q ? undefined : read.many },
                ...areas.map((a) => ({ href: href({ area: a.area, ...keep }), label: AREAS[a.area], active: a.area === area, count: q ? undefined : a.count })),
              ]}
            />
            <Disclosure look="text" label={inFilter > 0 ? `Filtrar (${inFilter})` : "Filtrar"} head={<p className="text-label text-muted">{howMany(read, asked, person?.name ?? null)}</p>}>
              <div className="flex flex-col gap-3 rounded-block bg-surface p-4">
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
              </div>
            </Disclosure>
          </LiveForm>
          <Results className="flex min-w-0 flex-col gap-6">
            <List session={session} read={read} asked={asked} open={open} filtered={filtered} href={href} />
          </Results>
        </LiveSearch>
      )}
    </>
  );

  return (
    <Page>
      <div className={open || writing ? "narrow:hidden" : "contents"}>
        <PageHead title="Registros" back={<BackLink href="/mais" className="lg:hidden">Conta e mais</BackLink>}>
          {none || writing ? null : (
            <Link href={write} scroll={false} data-new className={`relative ${button.primary} max-lg:hidden`}>
              <ButtonIcon name="plus" />
              Novo registro
              <LinkPending />
            </Link>
          )}
        </PageHead>
      </div>
      <Beside
        open={open ?? (writing ? NEW : null)}
        list={list}
        record={open ? <OneRecord session={session} id={open} list={href({ ate }).split("?")[1] ?? ""} /> : writing ? <NewEntry key={novo} list={href({ ate })} start={start} now={localMinute(new Date(), session.timezone)} /> : null}
      />
    </Page>
  );
}
