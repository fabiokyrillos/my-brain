import { UsTabs } from "../views";
import type { Metadata } from "next";
import { type Session, requireSession } from "@/lib/session";
import { type HouseMember, dayText, houseToday, readMembers } from "@/lib/house";
import { DEFAULT_TIMEZONE, localParts } from "@/lib/time";
import { oneOf } from "@/lib/vocab";
import { COUPLE, type Moment, markedBy, momentCounts, momentYears, readMoments } from "@/lib/us";
import { Columns, Page, PageHead } from "@/components/page";
import { Block, DayMonth, Empty, Row, Rows } from "@/components/block";
import { DeleteForm } from "@/components/delete-form";
import { Tabs } from "@/components/tabs";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { deleteMoment, markJar, writeMoment } from "./actions";
import { CityView, NewCity, TIP_FILTERS, TipView } from "./cities";
import { Draw } from "./draw";
import { LISTS, NewVisit, PlaceView, PlacesView } from "./places";
import { TRIP_LISTS, TripForm, TripView, TripsView } from "./trips";

export const metadata: Metadata = { title: "Nós · My Brain" };

// "Buscar dados" waits for a web search, which may take most of a minute.
export const maxDuration = 60;

const VIEWS = ["retrospectiva", "lugares", "viagens"] as const;

export default async function UsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const view = oneOf(VIEWS, param("ver")) ?? "retrospectiva";
  const year = /^\d{4}$/.test(param("ano")) ? Number(param("ano")) : Number(houseToday().slice(0, 4));
  const tripsView = () => {
    const db = session.supabase;
    if (param("viagem")) return <TripView db={db} id={param("viagem")} />;
    if (param("dica")) return <TipView db={db} id={param("dica")} stop={param("parada")} />;
    if (param("cidade")) {
      const filter = { status: oneOf(TIP_FILTERS, param("mostrar")) ?? "fazer", category: param("cat"), mustSee: param("imperdiveis") === "1", query: param("q") };
      return <CityView db={db} id={param("cidade")} f={filter} stop={param("parada")} />;
    }
    return <TripsView db={db} list={oneOf(TRIP_LISTS, param("lista")) ?? "viagens"} />;
  };

  const opens = () => {
    const db = session.supabase;
    if (view === "retrospectiva") return { label: "Novo momento", form: <NewMoment session={session} year={year} /> };
    if (view === "lugares") return param("lugar") ? undefined : { label: "Nova visita", form: <NewVisit db={db} /> };
    if (param("viagem") || param("dica") || param("cidade")) return undefined;
    return param("lista") === "cidades" ? { label: "Nova cidade", form: <NewCity db={db} /> } : { label: "Nova viagem", form: <TripForm /> };
  };

  return (
    <Page>
      <PageHead title="Nós" opens={opens()} />
      <UsTabs />

      {view === "retrospectiva" ? <YearView session={session} year={year} /> : null}
      {view === "lugares" && param("lugar") ? <PlaceView db={session.supabase} id={param("lugar")} notice={param("aviso")} editing={param("editar") === "1"} /> : null}
      {view === "lugares" && !param("lugar") ? (
        <PlacesView db={session.supabase} query={param("q")} kind={param("tipo")} list={oneOf(LISTS, param("lista")) ?? "visitados"} dish={[...param("prato")].length > 1 ? param("prato") : ""} focus={param("foco")} />
      ) : null}
      {view === "viagens" ? tripsView() : null}
    </Page>
  );
}

async function NewMoment({ session, year }: { session: Session; year: number }) {
  return <MomentForm members={await readMembers(session.supabase)} year={year} userId={session.userId} />;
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
      <Tabs label="Ano" tabs={years.map((y) => ({ href: `/nos?ano=${y}`, label: String(y), active: y === year }))} />

      <Columns
        wide="right"
        left={
          <Block title={`O ano de ${year}`}>
            {counts.length > 0 ? (
              <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7.5rem),1fr))] gap-3">
                {counts.map((c) => (
                  <div key={c.label} className="flex min-w-0 flex-col rounded-card bg-white p-3">
                    <dt className="text-label wrap-anywhere text-muted">{c.label}</dt>
                    <dd className="font-display text-heading font-bold">{c.total}</dd>
                    <dd className="text-meta text-muted">{c.in_pot} no potinho</dd>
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
              {toWrite.length > 0 ? <Block title="Momentos">{list(toWrite)}</Block> : null}
              {toWrite.length === 0 && inJar.length > 0 ? <p className="text-muted">Todos já estão no potinho.</p> : null}
              {inJar.length > 0 ? <Block title="No potinho">{list(inJar)}</Block> : null}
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
      quiet={Boolean(m.in_pot_at)}
      lead={<DayMonth date={m.happened_on} />}
      title={<span className="font-bold">{m.title}</span>}
      meta={[markedBy(members, m.marked_by), m.in_pot_at && `no potinho desde ${dayText(localParts(m.in_pot_at, DEFAULT_TIMEZONE).date)}`].filter(Boolean).join(" · ")}
      opens={{
        look: "edit",
        label: `Editar: ${m.title}`,
        form: (
          <div className="flex flex-col gap-4">
            {/* Mounted again when anything saved changes, so the fields show what is saved. */}
            <MomentForm key={JSON.stringify([m.title, m.body, m.happened_on, m.marked_by])} m={m} members={members} year={year} userId={null} />
            <DeleteForm action={deleteMoment} id={m.id} />
          </div>
        ),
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

function MomentForm({ m, members, year, userId }: { m?: Moment; members: HouseMember[]; year: number; userId: string | null }) {
  return (
    <NoticeForm action={writeMoment} submit={<SubmitButton className="self-end">{m ? "Salvar" : "Guardar"}</SubmitButton>}>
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
    </NoticeForm>
  );
}
