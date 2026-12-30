import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ratio } from "@/lib/chart";
import { formatMoney } from "@/lib/finance";
import { houseToday } from "@/lib/house";
import { photoLinks } from "@/lib/photos";
import type { RegionKind } from "@/lib/regions";
import { counted } from "@/lib/text";
import { CARDS_COOKIE, TRIPS } from "@/lib/trip-address";
import { type Spend, countLoose, readSpend } from "@/lib/trip-costs";
import { aheadOf, farWords, rangeOfYear, shortRange, shownOf } from "@/lib/trip-days";
import { type CostOrder, costsHref, linkedWords, tripPage } from "@/lib/trip-views";
import { type Trip, type Visited, readTripPhotos, readTrips, readVisited, tripCities, tripDates, visitedPage } from "@/lib/trips";
import { BackLink } from "@/components/back-link";
import { Badge } from "@/components/badge";
import { Block, Empty, LinkBlock, Row, Rows } from "@/components/block";
import { Columns } from "@/components/columns";
import { Meter } from "@/components/meter";
import { PageHead } from "@/components/page";
import { PhotoCard } from "@/components/photo-card";
import { Picture } from "@/components/picture";
import { Reach } from "@/components/reach";
import { Opener } from "@/components/sheet";
import { AllCosts } from "./all-costs";
import { CitiesView, RoundView } from "./cities";
import { tripStand } from "./cover";
import { PastLook, type PastTrip, PastTrips } from "./past-trips";
import { writeTrip } from "./trip-actions";
import { NewRow, TripFields, join } from "./trip-forms";
import { VisitedView } from "./visited";

export const TRIP_LISTS = ["viagens", "cidades", "paises"] as const;
export type TripList = (typeof TRIP_LISTS)[number];

/** The parts of the page that an address may ask for (`visao`): their ids. */
const PARTS: Record<string, string> = { feitas: "ja-fizemos", mapa: "onde-ja-estivemos" };
const newTrip = { label: "Nova viagem", form: <NewRow action={writeTrip} label="Criar" fields={<TripFields />} /> };

/** "Viagens", or, by its own address, the cities, "Onde já estivemos" or what every trip cost. `asked`: the part of the page that the address names. */
export async function TripsView({ db, list, query, photos, map, asked, order }: { db: SupabaseClient; list: TripList; query: string; photos: boolean; map: RegionKind; asked: string; order: CostOrder }) {
  if (list === "cidades") return photos ? <RoundView db={db} /> : <CitiesView db={db} query={query} />;
  if (list === "paises") return <VisitedView db={db} kind={map} />;
  if (asked === "custos") return <CostsView db={db} order={order} />;
  return <TripsPage db={db} asked={PARTS[asked]} />;
}

/** The trip that is on or comes next, those after it, those that are over, and the ways to what they cost and to where the two have been. */
async function TripsPage({ db, asked }: { db: SupabaseClient; asked?: string }) {
  const [trips, visited] = await Promise.all([readTrips(db), readVisited(db)]);
  if (trips.length === 0) {
    return (
      <>
        <Empty whole title="Para onde vocês vão?" opens={{ ...newTrip, label: "Planejar uma viagem", title: newTrip.label }}>
          Uma viagem junta roteiro, reservas, checklist e custos.
        </Empty>
        <Been visited={visited} />
      </>
    );
  }
  const today = houseToday();
  const { next, later } = aheadOf(trips);
  const past = trips.filter((t) => t.status === "past");
  const [photoOf, spent, kept] = await Promise.all([readTripPhotos(db), readSpend(db), cookies()]);
  const cards = kept.get(CARDS_COOKIE)?.value === "1";
  const coverOf = (t: Trip) => photoOf(t.trip_id).cover;
  // In one call: the one photo that is large, the small ones of the lines, and for a card both: its screen says which.
  const link = await photoLinks(
    db,
    trips.flatMap((t) => {
      const cover = coverOf(t);
      return !cover ? [] : t === next ? cover.photo : cards && t.status === "past" ? [cover.thumb, cover.photo] : cover.thumb;
    }),
  );
  const picture = (t: Trip, className: string, eager = false) => {
    const cover = coverOf(t);
    return <Picture src={cover ? link(cover[t === next ? "photo" : "thumb"]) : null} stand={tripStand(t.trip_id, photoOf(t.trip_id).city ?? undefined)} eager={eager} className={className} />;
  };
  const onCard = (t: Trip) => {
    const cover = coverOf(t);
    return <Picture src={cover ? link(cover.thumb) : null} large={cover ? link(cover.photo) : null} stand={tripStand(t.trip_id, photoOf(t.trip_id).city ?? undefined)} className="size-full" />;
  };
  const small = (t: Trip) => picture(t, "size-12 rounded-field desk:size-10");
  const rows: PastTrip[] = past.map((t) => {
    const cost = spent.get(t.trip_id);
    return {
      id: t.trip_id,
      href: tripPage(t.trip_id),
      starts_on: t.starts_on,
      title: t.title,
      meta: cards ? (t.starts_on && t.ends_on ? rangeOfYear(t.starts_on, t.ends_on) : "") : join(t.starts_on && t.ends_on && shortRange(t.starts_on, t.ends_on), tripCities(t)),
      amount: cost ? formatMoney(cost.total) : null,
      picture: cards ? onCard(t) : small(t),
    };
  });

  const ahead = next ? (
    <NextTrip t={next} today={today} picture={picture(next, "size-full", true)} />
  ) : (
    <div className="flex flex-wrap items-center justify-between gap-3 narrow:order-1">
      <p className="text-muted">Nenhuma viagem pela frente.</p>
      <div className="phone:hidden">
        <Opener look="tonal" {...newTrip}>
          {newTrip.form}
        </Opener>
      </div>
    </div>
  );
  const after =
    later.length > 0 ? (
      <div className="narrow:order-2">
        <Block title="Depois">
          <Rows label="Depois">
            {later.map((t) => (
              <Row
                key={t.trip_id}
                href={tripPage(t.trip_id)}
                picture={small(t)}
                title={<span className="font-semibold">{t.title}</span>}
                meta={t.status === "undated" ? "ainda sem datas" : tripDates(t)}
                trail={t.status === "undated" ? null : <span className="text-meta text-muted">{farWords(t, today)}</span>}
              />
            ))}
          </Rows>
        </Block>
      </div>
    ) : null;
  const ways = (
    <div className={`grid gap-3 narrow:order-4 ${cards ? "narrow:min-[36rem]:grid-cols-2" : "min-[36rem]:grid-cols-2"}`}>
      <LinkBlock close title="Quanto custou cada uma" href={costsHref()}>
        <p className="text-label font-normal text-muted">{linkedWords(trips.filter((t) => spent.has(t.trip_id)).length)}</p>
      </LinkBlock>
      <Been visited={visited} />
    </div>
  );
  const done =
    past.length > 0 ? (
      <div className="narrow:order-3">
        <Block id={PARTS.feitas} title="Já fizemos" count={counted(past.length, "viagem", "viagens")} close action={<PastLook cards={cards} />}>
          <PastTrips key={String(cards)} cards={cards} trips={rows} phone={cards ? 6 : shownOf(past, 6)} desk={cards ? 8 : shownOf(past, 9)} />
        </Block>
      </div>
    ) : null;
  return (
    <>
      <Opener phone dock="main" {...newTrip}>
        {newTrip.form}
      </Opener>
      {cards && done ? (
        // The cards take the width of the page, under what is ahead and all that stands beside it.
        <Columns
          mixed
          wide="left"
          left={ahead}
          right={
            <>
              {after}
              {ways}
            </>
          }
          below={done}
        />
      ) : (
        <Columns
          mixed
          left={
            <>
              {ahead}
              {after}
              {ways}
            </>
          }
          right={done}
        />
      )}
      {asked ? <Reach key={asked} id={asked} asked /> : null}
    </>
  );
}

/** The one trip that stands out: its photo, with what is known of it at the foot. */
function NextTrip({ t, today, picture }: { t: Trip; today: string; picture: React.ReactNode }) {
  return (
    <div className="min-w-0 narrow:order-1">
      <PhotoCard href={tripPage(t.trip_id)} picture={picture} state={<Badge look="sun">{farWords(t, today)}</Badge>} title={t.title} line={join(tripDates(t), tripCities(t))}>
        {t.checklist_total > 0 ? (
          <div className="flex items-center gap-3 pt-1">
            <div className="min-w-12 flex-1">
              <Meter pieces={[{ size: ratio(t.checklist_done, t.checklist_total), look: "left" }]} />
            </div>
            <span className="text-label">
              <span className="sr-only">Checklist: </span>
              {t.checklist_done} de {t.checklist_total}
            </span>
          </div>
        ) : null}
      </PhotoCard>
    </div>
  );
}

/** The way to "Onde já estivemos", with how many countries and states. */
function Been({ visited }: { visited: Visited[] }) {
  const [countries, states] = (["country", "state"] as const).map((kind) => visited.filter((v) => v.kind === kind).length);
  return (
    <LinkBlock close id={PARTS.mapa} title="Onde já estivemos" href={visitedPage()}>
      <p className="text-label font-normal text-muted">{join(countries > 0 && counted(countries, "país", "países"), states > 0 && counted(states, "estado", "estados")) || "nada marcado ainda"}</p>
    </LinkBlock>
  );
}

/** "Custos", a page that "Viagens" leads to: every trip that has purchases, side by side. */
async function CostsView({ db, order }: { db: SupabaseClient; order: CostOrder }) {
  const [trips, spent, loose]: [Trip[], Map<string, Spend>, number] = await Promise.all([readTrips(db), readSpend(db), countLoose(db)]);
  return (
    <>
      <PageHead title="Custos" back={<BackLink href={TRIPS}>Viagens</BackLink>} />
      <AllCosts trips={trips} spent={spent} loose={loose} order={order} page={(id) => tripPage(id, "custos")} />
    </>
  );
}
