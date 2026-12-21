import Link from "next/link";
import type { Metadata } from "next";
import { type Session, requireSession } from "@/lib/session";
import { type HouseMember, dayText, houseToday, readMembers } from "@/lib/house";
import { DEFAULT_TIMEZONE, localParts } from "@/lib/time";
import { oneOf } from "@/lib/vocab";
import { COUPLE, type Moment, dayWords, markedBy, momentCounts, momentYears, readMoments } from "@/lib/us";
import { Nav } from "@/components/nav";
import { ConfirmButton } from "@/components/confirm-button";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { deleteMoment, markJar, writeMoment } from "./actions";
import { CityView, TIP_FILTERS, TipView } from "./cities";
import { Draw } from "./draw";
import { LISTS, PlaceView, PlacesView } from "./places";
import { card, quiet, save, summary, tab } from "./styles";
import { TRIP_LISTS, TripView, TripsView } from "./trips";

export const metadata: Metadata = { title: "Nós · My Brain" };

// "Buscar dados" waits for a web search, which may take most of a minute.
export const maxDuration = 60;

const VIEWS = { retrospectiva: "Retrospectiva", lugares: "Lugares", viagens: "Viagens" } as const;

export default async function UsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const view = oneOf(Object.keys(VIEWS) as (keyof typeof VIEWS)[], param("ver")) ?? "retrospectiva";
  const year = /^\d{4}$/.test(param("ano")) ? Number(param("ano")) : Number(houseToday().slice(0, 4));
  const tripsView = () => {
    const db = session.supabase;
    if (param("viagem")) return <TripView db={db} id={param("viagem")} />;
    if (param("dica")) return <TipView db={db} id={param("dica")} />;
    if (param("cidade")) {
      const filter = { status: oneOf(TIP_FILTERS, param("mostrar")) ?? "fazer", category: param("cat"), mustSee: param("imperdiveis") === "1", query: param("q") };
      return <CityView db={db} id={param("cidade")} f={filter} />;
    }
    return <TripsView db={db} list={oneOf(TRIP_LISTS, param("lista")) ?? "viagens"} />;
  };

  return (
    <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
      <Nav />
      <h1 className="text-2xl font-semibold">Nós</h1>
      <div className="flex gap-4 border-b border-neutral-200 text-sm">
        {Object.entries(VIEWS).map(([k, label]) => (
          <Link key={k} href={k === "retrospectiva" ? "/nos" : `/nos?ver=${k}`} aria-current={k === view ? "page" : undefined} className={tab(k === view)}>
            {label}
          </Link>
        ))}
      </div>

      {view === "retrospectiva" ? <YearView session={session} year={year} /> : null}
      {view === "lugares" && param("lugar") ? <PlaceView db={session.supabase} id={param("lugar")} notice={param("aviso")} editing={param("editar") === "1"} /> : null}
      {view === "lugares" && !param("lugar") ? (
        <PlacesView db={session.supabase} query={param("q")} kind={param("tipo")} list={oneOf(LISTS, param("lista")) ?? "visitados"} dish={param("prato")} focus={param("foco")} />
      ) : null}
      {view === "viagens" ? tripsView() : null}
    </main>
  );
}

async function YearView({ session, year }: { session: Session; year: number }) {
  const db = session.supabase;
  const [years, counts, moments, members] = await Promise.all([momentYears(db), momentCounts(db, year), readMoments(db, year), readMembers(db)]);
  const toWrite = moments.filter((m) => !m.in_pot_at);
  const inJar = moments.filter((m) => m.in_pot_at);
  const list = (rows: Moment[]) => (
    <ul className="flex flex-col gap-2">
      {rows.map((m) => (
        <MomentCard key={m.id} m={m} members={members} year={year} />
      ))}
    </ul>
  );

  return (
    <>
      <nav aria-label="Ano" className="flex flex-wrap gap-2 text-sm">
        {years.map((y) => (
          <Link
            key={y}
            href={`/nos?ano=${y}`}
            aria-current={y === year ? "page" : undefined}
            className={`rounded-md px-3 py-1 ${y === year ? "bg-neutral-900 text-white" : "border border-neutral-300"}`}
          >
            {y}
          </Link>
        ))}
      </nav>

      {counts.length > 0 ? (
        <dl className="flex flex-wrap gap-2">
          {counts.map((c) => (
            <div key={c.label} className="flex min-w-24 flex-1 flex-col rounded-lg bg-neutral-50 px-3 py-2">
              <dt className="text-sm text-neutral-600">{c.label}</dt>
              <dd className="text-xl font-semibold">{c.total}</dd>
              <dd className="text-xs text-neutral-500">{c.in_pot} no potinho</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-neutral-500">Nenhum momento em {year} ainda.</p>
      )}

      <Draw key={year} year={year} />

      {toWrite.length > 0 ? list(toWrite) : null}
      {toWrite.length === 0 && inJar.length > 0 ? <p className="text-sm text-neutral-500">Todos já estão no potinho.</p> : null}

      <details className={card}>
        <summary className={summary}>Novo momento</summary>
        <div className="px-3 pb-3">
          <MomentForm members={members} year={year} userId={session.userId} />
        </div>
      </details>

      {inJar.length > 0 ? (
        <section className="flex flex-col gap-2 text-neutral-500">
          <h2 className="font-medium">No potinho</h2>
          {list(inJar)}
        </section>
      ) : null}
    </>
  );
}

function MomentCard({ m, members, year }: { m: Moment; members: HouseMember[]; year: number }) {
  return (
    <li className={card}>
      <div className="flex flex-col gap-1 px-3 py-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col">
            <span className="text-xs text-neutral-500">
              {dayWords(m.happened_on)} · {markedBy(members, m.marked_by)}
            </span>
            <strong className="break-words font-medium">{m.title}</strong>
          </div>
          <form action={markJar} className="shrink-0">
            <input type="hidden" name="id" value={m.id} />
            <input type="hidden" name="in_jar" value={m.in_pot_at ? "0" : "1"} />
            <SubmitButton className={quiet}>{m.in_pot_at ? "Tirar do potinho" : "No potinho"}</SubmitButton>
          </form>
        </div>
        {m.body ? <p className="whitespace-pre-wrap break-words text-sm">{m.body}</p> : null}
        {m.in_pot_at ? <span className="text-xs">no potinho desde {dayText(localParts(m.in_pot_at, DEFAULT_TIMEZONE).date)}</span> : null}
      </div>
      <details className="border-t border-neutral-200">
        <summary className={summary}>Editar</summary>
        <div className="flex flex-col gap-3 px-3 pb-3">
          {/* Mounted again when anything saved changes, so the fields show what is saved. */}
          <MomentForm key={JSON.stringify([m.title, m.body, m.happened_on, m.marked_by])} m={m} members={members} year={year} userId={null} />
          <form action={deleteMoment} className="self-start">
            <input type="hidden" name="id" value={m.id} />
            <ConfirmButton />
          </form>
        </div>
      </details>
    </li>
  );
}

function MomentForm({ m, members, year, userId }: { m?: Moment; members: HouseMember[]; year: number; userId: string | null }) {
  return (
    <NoticeForm action={writeMoment} keep className="flex flex-col gap-2 text-neutral-900">
      <input type="hidden" name="id" value={m?.id ?? ""} />
      <input type="hidden" name="year" value={year} />
      <Field label="Título">
        <input name="title" defaultValue={m?.title} required maxLength={120} className={inputClass} />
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
      <SubmitButton className={save}>{m ? "Salvar" : "Guardar"}</SubmitButton>
    </NoticeForm>
  );
}
