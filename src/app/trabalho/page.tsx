import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { Block, Empty, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Columns } from "@/components/columns";
import { LinkPending } from "@/components/link-pending";
import { KeptParams, LiveForm, LiveSearch, Results, SearchField } from "@/components/live-form";
import { Page, PageHead } from "@/components/page";
import { Segments } from "@/components/tabs";
import { requireSession } from "@/lib/session";
import { localMinute, todayLocal } from "@/lib/time";
import { COMPANIES, type Item, LOOSE, MOST, type Place, VIEWS, type View, WORK, noteHref, placeOf, readCompanies, readItems, readLoose, readOutcomes, readOverview, readWorkPeople, searchWork, workHref } from "@/lib/work";
import { Companies } from "./cards";
import { NewCompany } from "./empresas/company-forms";
import { List, PeopleChips } from "./list";
import { Meeting } from "./meeting";
import { NoteMeeting } from "./meeting-form";
import { MeetingRow } from "./rows";

export const metadata: Metadata = { title: "Trabalho · My Brain" };

// "Anotar reunião" waits for the assistant, which may take most of a minute.
export const maxDuration = 60;

type Session = Awaited<ReturnType<typeof requireSession>>;

/** The meetings last held, under what is open. */
const LAST = 3;

/** What is in the view that was asked for. What has no company is a read of its own. */
function readView({ supabase: db, userId }: Session, { company, person, view, q, many }: Place): Promise<Item[]> {
  if (q) return searchWork(db, userId, q, company);
  const status = view === "feitas" ? ("done" as const) : ("open" as const);
  const limit = view === "abertas" ? MOST : many;
  if (company === LOOSE) return readLoose(db, userId, view === "reunioes" ? { kind: "meeting", limit } : { status, limit });
  return readItems(db, { company, person, limit, ...(view === "reunioes" ? { kind: "meeting" } : { status }) });
}

/** Work: what was asked of the member and what they promised, by company, with the meetings that it came from. Only they see it. */
export default async function WorkPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession();
  const { supabase: db, userId, timezone: tz } = session;
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const asked = placeOf(param);
  if (param("id")) return <Meeting session={session} id={param("id")} />;
  if (param("novo")) {
    const [companies, people] = await Promise.all([readCompanies(db), readWorkPeople(db)]);
    return (
      <Page>
        <PageHead title="Anotar reunião" back={<BackLink href={WORK}>Trabalho</BackLink>} />
        <NoteMeeting companies={companies.filter((c) => !c.ended_on || c.id === asked.company)} people={people} company={asked.company} now={localMinute(new Date(), tz)} />
      </Page>
    );
  }

  const today = todayLocal(tz);
  const aside = asked.view === "abertas" && !asked.q && !asked.person;
  const [overview, people, items, last] = await Promise.all([
    readOverview(db, today),
    readWorkPeople(db),
    readView(session, asked),
    !aside ? [] : asked.company === LOOSE ? readLoose(db, userId, { kind: "meeting", limit: LAST }) : readItems(db, { company: asked.company, kind: "meeting", limit: LAST }),
  ]);
  const chosen = overview.find((o) => (o.company_id ?? LOOSE) === asked.company);
  if (asked.company && !chosen) redirect(workHref({ ...asked, company: null, person: null }));
  const outcomes = await readOutcomes(
    db,
    [...items, ...last].filter((i) => i.kind === "meeting").map((i) => i.id),
  );

  const known = overview.filter((o) => o.company_id !== null);
  const at = known.filter((o) => !o.ended_on);
  const loose = overview.filter((o) => o.company_id === null && (o.open > 0 || o.last_meeting !== null || asked.company === LOOSE));
  const cards = [...at, ...loose];
  const ended = known.filter((o) => o.ended_on);
  /** One company alone needs no card: its name is in the head. */
  const alone = cards.length === 1 && at.length === 1 && ended.length === 0 ? at[0] : null;
  const one = Boolean(asked.company) || alone !== null;
  const theirs = asked.company ? people.filter((p) => p.company_id === asked.company) : [];
  const none = known.length === 0 && loose.length === 0 && items.length === 0 && !asked.q && asked.view === "abertas";

  const head = (
    <PageHead title="Trabalho" back={<BackLink phone href="/mais">Conta</BackLink>} more={[{ label: "Empresas", href: COMPANIES }]} under={alone ? <p className="text-label text-muted wrap-anywhere">{alone.company}</p> : undefined} />
  );
  if (none) {
    return (
      <Page>
        {head}
        <Empty
          whole
          title="Nada do trabalho ainda."
          opens={{ label: "Nova empresa", form: <NewCompany /> }}
          action={
            <Link href={noteHref(null)} className={`relative ${button.secondary}`}>
              Anotar reunião
              <LinkPending />
            </Link>
          }
        >
          Conte no WhatsApp, por texto ou áudio: “tive reunião com a Marina, da Náutica. Ela pediu o relatório até sexta e ficou decidido que a entrega é na segunda”. Só você vê.
        </Empty>
      </Page>
    );
  }

  const row = (m: Item) => <MeetingRow key={m.id} meeting={m} kinds={outcomes.get(m.id) ?? []} today={today} tz={tz} one={one} />;
  return (
    <Page act={{ label: "Anotar reunião", href: noteHref(asked.company) }}>
      {head}
      <LiveSearch>
        <Columns
          wide="left"
          mixed
          left={
            <>
              <div className="flex min-w-0 flex-col gap-3 narrow:order-2">
                <LiveForm path={WORK}>
                  <KeptParams names={["empresa", "visao"]} />
                  <SearchField round bar name="q" value={asked.q} label="Buscar no trabalho" words="Buscar no trabalho" />
                </LiveForm>
                {asked.q ? null : <Segments label="Trabalho" stay tabs={(Object.keys(VIEWS) as View[]).map((view) => ({ href: workHref({ company: asked.company, person: asked.person, view }), label: VIEWS[view], active: asked.view === view }))} />}
                {theirs.length > 1 && !asked.q ? <PeopleChips people={theirs} asked={asked} /> : null}
              </div>
              <Results className="flex min-w-0 flex-col gap-section narrow:order-3">
                <List items={items} outcomes={outcomes} asked={asked} today={today} tz={tz} one={one} />
              </Results>
            </>
          }
          right={
            cards.length > 1 || ended.length > 0 || last.length > 0 ? (
              <>
                {cards.length > 1 || ended.length > 0 ? <Companies cards={cards.length > 1 ? cards : []} ended={ended} asked={asked} today={today} tz={tz} /> : null}
                {last.length > 0 ? (
                  <div className="min-w-0 narrow:order-4">
                    <Block
                      title="Reuniões"
                      action={
                        last[0].found > last.length ? (
                          <Link href={workHref({ company: asked.company, view: "reunioes" })} className={`relative ${button.tonal}`}>
                            Ver todas
                            <LinkPending />
                          </Link>
                        ) : null
                      }
                    >
                      <Rows>{last.map(row)}</Rows>
                    </Block>
                  </div>
                ) : null}
              </>
            ) : null
          }
        />
      </LiveSearch>
    </Page>
  );
}
