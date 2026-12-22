import { UsTabs } from "../views";
import type { Metadata } from "next";
import { type Session, requireSession } from "@/lib/session";
import { type HouseMember, houseToday, readMembers } from "@/lib/house";
import { counted } from "@/lib/text";
import { DEFAULT_TIMEZONE, lastTime, localParts } from "@/lib/time";
import { oneOf } from "@/lib/vocab";
import { COUPLE, type Moment, markedBy, momentCounts, momentYears, readMoments } from "@/lib/us";
import { Page, PageHead } from "@/components/page";
import { Block, DayMonth, Empty, Row, Rows } from "@/components/block";
import { Columns } from "@/components/columns";
import { Segments } from "@/components/tabs";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { deleteMoment, markJar, writeMoment } from "./actions";
import { CityView, TIP_FILTERS, TipView } from "./cities";
import { Draw } from "./draw";
import { LISTS, PlaceView, PlacesView } from "./places";
import { TRIP_LISTS, TRIP_TABS, TripView, TripsView } from "./trips";

export const metadata: Metadata = { title: "Nós · My Brain" };

// "Buscar dados" waits for a web search, which may take most of a minute.
export const maxDuration = 60;

const VIEWS = ["viagens", "lugares", "retrospectiva"] as const;

export default async function UsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const view = oneOf(VIEWS, param("ver")) ?? "viagens";
  const year = /^\d{4}$/.test(param("ano")) ? Number(param("ano")) : Number(houseToday().slice(0, 4));
  const tripsView = () => {
    const db = session.supabase;
    const from = { stop: param("parada"), tab: param("aba") };
    if (param("viagem")) return <TripView db={db} id={param("viagem")} tab={oneOf(TRIP_TABS, param("aba")) ?? "geral"} />;
    if (param("dica")) return <TipView db={db} id={param("dica")} from={from} />;
    if (param("cidade")) {
      const filter = { status: oneOf(TIP_FILTERS, param("mostrar")) ?? "fazer", category: param("cat"), mustSee: param("imperdiveis") === "1", query: param("q") };
      return <CityView db={db} id={param("cidade")} f={filter} from={from} />;
    }
    return <TripsView db={db} list={oneOf(TRIP_LISTS, param("lista")) ?? "viagens"} query={param("q")} map={param("mapa") === "brasil" ? "state" : "country"} />;
  };

  /** One place, trip, city or tip has the way back to its list, and not the buttons of a root page. */
  const inner = ["lugar", "viagem", "cidade", "dica"].some(param);
  /** A trip, a city or a tip opened from one, and "Onde já estivemos" have their own head; `UsTabs` leaves too. */
  const ownHead = view === "viagens" && Boolean(param("viagem") || param("lista") === "paises" || (param("parada") && (param("cidade") || param("dica"))));

  return (
    <Page>
      {ownHead ? null : <PageHead title="Nós" root={!inner} />}
      <UsTabs />

      {view === "retrospectiva" ? <YearView session={session} year={year} /> : null}
      {view === "lugares" && param("lugar") ? <PlaceView db={session.supabase} id={param("lugar")} notice={param("aviso")} editing={param("editar") === "1"} registering={param("registrar") === "1"} /> : null}
      {view === "lugares" && !param("lugar") ? (
        <PlacesView db={session.supabase} query={param("q")} kind={param("tipo")} list={oneOf(LISTS, param("lista")) ?? "visitados"} focus={param("foco")} />
      ) : null}
      {view === "viagens" ? tripsView() : null}
    </Page>
  );
}

async function NewMoment({ session, year }: { session: Session; year: number }) {
  return (
    <NoticeForm action={writeMoment} submit={<SubmitButton className="self-end">Guardar</SubmitButton>}>
      <MomentFields members={await readMembers(session.supabase)} year={year} userId={session.userId} />
    </NoticeForm>
  );
}

async function YearView({ session, year }: { session: Session; year: number }) {
  const db = session.supabase;
  const [years, counts, moments, members] = await Promise.all([momentYears(db), momentCounts(db, year), readMoments(db, year), readMembers(db)]);
  const toWrite = moments.filter((m) => !m.in_pot_at);
  const inJar = moments.filter((m) => m.in_pot_at);
  const list = (rows: Moment[]) => (
    <Rows>
      {rows.map((m) => (
        <MomentRow key={m.id} m={m} members={members} year={year} />
      ))}
    </Rows>
  );

  return (
    <>
      {years.length > 1 ? <Segments label="Ano" tabs={years.map((y) => ({ href: `/nos?ver=retrospectiva&ano=${y}`, label: String(y), active: y === year }))} /> : null}

      <Columns
        wide="right"
        left={
          <Block title={`O ano de ${year}`} opens={{ label: "Novo momento", form: <NewMoment session={session} year={year} /> }}>
            {counts.length > 0 ? (
              <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7.5rem),1fr))] gap-3">
                {counts.map((c) => (
                  <div key={c.label} className="flex min-w-0 flex-col rounded-card bg-white p-3">
                    <dt className="text-label wrap-anywhere text-muted">{c.label}</dt>
                    <dd className="font-display text-heading font-bold">{c.total}</dd>
                    {c.in_pot > 0 ? <dd className="text-meta text-muted">{c.in_pot} no potinho</dd> : null}
                  </div>
                ))}
              </dl>
            ) : (
              <Empty>Nenhum momento em {year} ainda. Guarde o primeiro em “Novo momento”.</Empty>
            )}
            <p className="text-meta text-muted">O potinho é o pote de casa: o papel de cada momento vai para lá. Marque aqui quando o papel já estiver no pote.</p>
            <Draw key={year} year={year} />
          </Block>
        }
        right={
          moments.length > 0 ? (
            <>
              {toWrite.length > 0 ? <Block title="Momentos" count={counted(toWrite.length, "momento", "momentos")}>{list(toWrite)}</Block> : null}
              {toWrite.length === 0 && inJar.length > 0 ? <p className="text-muted">Todos já estão no potinho.</p> : null}
              {inJar.length > 0 ? <Block title="No potinho" count={counted(inJar.length, "momento", "momentos")}>{list(inJar)}</Block> : null}
            </>
          ) : null
        }
      />
    </>
  );
}

function MomentRow({ m, members, year }: { m: Moment; members: HouseMember[]; year: number }) {
  return (
    <Row
      roomy
      quiet={Boolean(m.in_pot_at)}
      lead={<DayMonth date={m.happened_on} />}
      title={m.title}
      meta={[markedBy(members, m.marked_by), m.in_pot_at && `no potinho desde ${lastTime(localParts(m.in_pot_at, DEFAULT_TIMEZONE).date, houseToday())}`]}
      edit={{
        name: `Editar: ${m.title}`,
        title: "Editar momento",
        action: writeMoment,
        fields: <MomentFields m={m} members={members} year={year} userId={null} />,
        remove: { action: deleteMoment, id: m.id },
      }}
    >
      {m.body ? <p className="pt-1 whitespace-pre-wrap">{m.body}</p> : null}
      <NoticeForm action={markJar} submit={<SubmitButton kind="text">{m.in_pot_at ? "Tirar do potinho" : "No potinho"}</SubmitButton>}>
        <input type="hidden" name="id" value={m.id} />
        <input type="hidden" name="in_jar" value={m.in_pot_at ? "0" : "1"} />
      </NoticeForm>
    </Row>
  );
}

function MomentFields({ m, members, year, userId }: { m?: Moment; members: HouseMember[]; year: number; userId: string | null }) {
  return (
    <>
      <input type="hidden" name="id" value={m?.id ?? ""} />
      <input type="hidden" name="year" value={year} />
      <Field label="Título">
        <input data-focus={m ? undefined : ""} name="title" defaultValue={m?.title} required maxLength={120} className={inputClass} />
      </Field>
      <div className={pairClass}>
        <Field label="Data">
          <input type="date" name="date" defaultValue={m?.happened_on ?? houseToday()} max={houseToday()} required className={inputClass} />
        </Field>
        <Field label="Quem marca">
          <Select name="marked_by" options={Object.fromEntries(members.map((x) => [x.id, x.display_name]))} value={m ? m.marked_by : userId} empty={COUPLE} />
        </Field>
      </div>
      <Field label="Texto">
        <textarea name="body" defaultValue={m?.body ?? ""} rows={4} maxLength={4000} className={inputClass} />
      </Field>
    </>
  );
}
