import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { areasOf, dayMark, entryTitle, groups, listed, wholeDay } from "@/lib/entries";
import { cardWords, expiriesOf } from "@/lib/expiries";
import { escapeLike } from "@/lib/finance";
import { readMembers } from "@/lib/house";
import type { Session } from "@/lib/session";
import { addDays, isDate, localParts, startOfDay, todayLocal } from "@/lib/time";
import { AREAS, type Area, KINDS, type Kind, VISIBILITIES } from "@/lib/vocab";
import { FileCount, Ours } from "@/components/badge";
import { Block, Empty, OPEN, Rows } from "@/components/block";
import { button } from "@/components/button";
import { ClearLink } from "@/components/clear-link";
import { LinkPending } from "@/components/link-pending";
import { OpenTalk } from "@/components/shell";

/** What the list is asked for. `people`: the ids of the one chosen. `before`: the last record of the page before this one. */
export type Asked = { q: string; from: string; to: string; area: Area | null; kind: Kind | null; people: string[] | null; before: Mark | null };
export type Mark = { at: string; id: string };

const SHOWN = 50;
/** The most rows that one read brings. */
const READ = 1000;

type Entry = {
  id: string;
  owner_id: string;
  visibility: keyof typeof VISIBILITIES;
  occurred_at: string;
  kind: Kind;
  area: Area | null;
  summary: string | null;
  raw_text: string;
  expires_on: string | null;
  entry_people: { people: { name: string } | null }[];
  attachments: { count: number }[];
};
const COLUMNS = "id, owner_id, visibility, occurred_at, kind, area, summary, raw_text, expires_on, entry_people(people(name)), attachments(count)";

type Db = SupabaseClient;
/** Every read of the list, with what was asked for but the area. */
function matching(db: Db, columns: string, { from, to, kind, people }: Asked, tz: string) {
  let query = db.from("entries").select(people ? `${columns}, chosen:entry_people!inner()` : columns);
  if (isDate(from)) query = query.gte("occurred_at", startOfDay(from, tz).toISOString());
  if (isDate(to)) query = query.lt("occurred_at", startOfDay(addDays(to, 1), tz).toISOString());
  if (kind) query = query.eq("kind", kind);
  if (people) query = query.in("chosen.person_id", people);
  return query.order("occurred_at", { ascending: false }).order("id", { ascending: false });
}

type Bone = { id: string; occurred_at: string; area: Area | null };
/** All of them, only with what is counted: how many there are, in each group and of each area. */
async function bones(db: Db, asked: Asked, tz: string) {
  const all: Bone[] = [];
  for (;;) {
    const { data, error } = await matching(db, "id, occurred_at, area", asked, tz).range(all.length, all.length + READ - 1);
    if (error) throw new Error("could not count the records");
    all.push(...(data as unknown as Bone[]));
    if (data.length < READ) return all;
  }
}

/** One page of the list, newest first. */
async function page(db: Db, asked: Asked, tz: string) {
  let query = matching(db, COLUMNS, asked, tz);
  if (asked.area) query = query.eq("area", asked.area);
  if (asked.before) query = query.or(`occurred_at.lt."${asked.before.at}",and(occurred_at.eq."${asked.before.at}",id.lt.${asked.before.id})`);
  const { data, error } = await query.limit(SHOWN);
  if (error) throw new Error("could not read the records");
  return data as unknown as Entry[];
}

/** What a search finds, the closest first. `search_entries` finds whole words; while one is being typed, the records that hold its letters come after those. */
async function search(db: Db, asked: Asked, tz: string) {
  const { q, from, to, area, kind, people } = asked;
  const part = JSON.stringify(`%${escapeLike(q)}%`);
  let holding = matching(db, "id", asked, tz).or(`summary.ilike.${part},raw_text.ilike.${part}`);
  if (area) holding = holding.eq("area", area);
  const since = isDate(from) ? startOfDay(from, tz).toISOString() : null;
  const before = isDate(to) ? startOfDay(addDays(to, 1), tz).toISOString() : null;
  const [held, ...found] = await Promise.all([
    holding.limit(SHOWN),
    ...(people ?? [null]).map((person) => db.rpc("search_entries", { p_query: q, p_from: since, p_to: before, p_area: area, p_kind: kind, p_person_id: person, p_limit: SHOWN })),
  ]);
  if (held.error || found.some((f) => f.error)) throw new Error("could not search the records");
  const ids = [...new Set([...found.flatMap((f) => (f.data ?? []) as { id: string }[]), ...((held.data ?? []) as unknown as { id: string }[])].map((e) => e.id))].slice(0, SHOWN);
  if (ids.length === 0) return [];
  const { data, error } = await db.from("entries").select(COLUMNS).in("id", ids);
  if (error) throw new Error("could not read the records");
  return (data as unknown as Entry[]).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}

/** What the page shows of the list, read all at once. */
export async function readList({ supabase: db, timezone: tz }: Session, asked: Asked) {
  const [all, entries, members] = await Promise.all([bones(db, asked, tz), asked.q ? search(db, asked, tz) : page(db, asked, tz), readMembers(db)]);
  const inArea = asked.area ? all.filter((e) => e.area === asked.area) : all;
  const last = entries.at(-1);
  return {
    entries,
    expiries: await expiriesOf(db, entries),
    /** The records that the list is made of, on every page of it. */
    all: inArea,
    areas: areasOf(all),
    many: all.length,
    older: !asked.q && last && inArea.at(-1)?.id !== last.id ? { at: last.occurred_at, id: last.id } : null,
    names: new Map(members.map((m) => [m.id, m.display_name])),
  };
}
type Read = Awaited<ReturnType<typeof readList>>;

/** Above the list. Never a zero: what stands in its place says it. */
export function howMany({ entries, all }: Read, { q, area }: Asked, person: string | null) {
  const n = q ? entries.length : all.length;
  return n > 0 ? listed(n, { area, person, most: q ? SHOWN : undefined }) : null;
}

/**
 * One record of the list: its day at the left, its title in two lines at most, a line of facts, of which the day it
 * expires is never the one that is cut, and at the end, small, its files and whether it is of the two. On a computer the
 * title has one line, so that none changes its height when one opens beside them (`here`).
 */
function EntryRow({ href, here, date, today, title, line, expiry, files, ours }: { href: string; here: boolean; date: string; today: string; title: string; line: string; expiry?: string; files: number; ours: boolean }) {
  const { day, under, year } = dayMark(date, today);
  return (
    <li className={`answers relative flex min-w-0 items-start gap-3 py-2.5 desk:py-2 ${here ? OPEN : ""}`}>
      <p className="w-9 shrink-0 text-center">
        <span className="sr-only">{wholeDay(date)}</span>
        <span aria-hidden className="flex flex-col items-center">
          <span className="font-display text-title-2 leading-tight">{day}</span>
          <span className="text-nav text-muted">{under}</span>
          {year ? <span className="text-nav text-muted">{year}</span> : null}
        </span>
      </p>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 wrap-anywhere">
        <h3 className="line-clamp-2 text-body font-semibold text-ink desk:line-clamp-1">
          <Link href={href} scroll={false} aria-current={here ? "true" : undefined} className="stretch">
            {title}
            <LinkPending />
          </Link>
        </h3>
        <p className="flex min-w-0 text-meta text-muted">
          <span className="min-w-0 truncate">{line}</span>
          {expiry ? <span className="max-w-full shrink-0 whitespace-pre-wrap"> · {expiry}</span> : null}
        </p>
      </div>
      {files > 0 || ours ? (
        <p className="flex shrink-0 items-center gap-2 pt-1 text-meta">
          <FileCount n={files} />
          {ours ? <Ours /> : null}
        </p>
      ) : null}
    </li>
  );
}

/** The records: in groups by when it happened, or, in a search, the closest first. `href`: this list with something changed in its address. */
export function List({ session, read, asked, open, filtered, href }: { session: Session; read: Read; asked: Asked; open: string | null; filtered: boolean; href: (change: Record<string, string>) => string }) {
  const { timezone: tz, userId } = session;
  const today = todayLocal(tz);
  const card = (e: Entry) => {
    const [person] = e.entry_people.flatMap((p) => p.people?.name ?? []).sort((a, b) => a.localeCompare(b, "pt-BR"));
    const files = e.attachments[0]?.count ?? 0;
    const others = e.owner_id !== userId;
    const expiry = read.expiries.get(e.id);
    return (
      <EntryRow
        key={e.id}
        href={href({ id: e.id, ate: asked.before ? markOf(asked.before) : "" })}
        here={e.id === open}
        date={localParts(e.occurred_at, tz).date}
        today={today}
        title={entryTitle(e)}
        line={[KINDS[e.kind], e.area && AREAS[e.area], others && `por ${read.names.get(e.owner_id) ?? "outra pessoa"}`, person && `com ${person}`].filter(Boolean).join(" · ")}
        expiry={expiry && cardWords(expiry)}
        files={files}
        ours={e.visibility === "household"}
      />
    );
  };

  if (read.entries.length === 0) {
    return asked.q ? (
      <Empty
        title="Nada com essas palavras."
        action={
          <OpenTalk to="write" fresh text={asked.q} className={button.secondary}>
            Perguntar na conversa
          </OpenTalk>
        }
      >
        A conversa procura pelo sentido, não só pelas palavras.
      </Empty>
    ) : filtered ? (
      <Empty title="Nenhum registro com estes filtros." action={<ClearLink href={href({ from: "", to: "", kind: "", person: "", area: "", id: open ?? "" })}>Limpar filtros</ClearLink>}>
        Mude os filtros ou a área.
      </Empty>
    ) : (
      <Empty>Nenhum registro antes deste.</Empty>
    );
  }
  if (asked.q) return <Rows>{read.entries.map(card)}</Rows>;
  return (
    <>
      {groups(read.entries, read.all, today, tz).map((g) => (
        <Block key={g.key} title={g.name} count={String(g.count)}>
          <Rows>{g.rows.map(card)}</Rows>
        </Block>
      ))}
      {asked.before || read.older ? (
        <div className="flex justify-between">
          {asked.before ? (
            <Link href={href({ ate: "" })} className={`relative ${button.tonal}`}>
              Mais recentes
              <LinkPending />
            </Link>
          ) : (
            <span />
          )}
          {read.older ? (
            <Link href={href({ ate: markOf(read.older) })} className={`relative ${button.tonal}`}>
              Mais antigos
              <LinkPending />
            </Link>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

const markOf = ({ at, id }: Mark) => `${at}~${id}`;
