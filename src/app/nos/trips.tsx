import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ratio } from "@/lib/chart";
import { formatMoney } from "@/lib/finance";
import { houseToday } from "@/lib/house";
import { photoLinks } from "@/lib/photos";
import type { RegionKind } from "@/lib/regions";
import { counted } from "@/lib/text";
import type { Order } from "@/lib/list-order";
import { CARDS_COOKIES, COSTS, type Looked, TRIPS } from "@/lib/trip-address";
import { countLoose, readSpend } from "@/lib/trip-costs";
import { aheadOf, farWords, rangeOfYear, shortRange } from "@/lib/trip-days";
import { costRows, linkedWords, tripPage } from "@/lib/trip-views";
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
import { type PastTrip, PastTrips } from "./past-trips";
import { writeTrip } from "./trip-actions";
import { NewRow, TripFields, join } from "./trip-forms";
import { ListOrCards } from "./trip-looks";
import { VisitedView } from "./visited";

export const TRIP_LISTS = ["viagens", "cidades", "paises"] as const;
export type TripList = (typeof TRIP_LISTS)[number];

/** The parts of the page that an address may ask for (`visao`): their ids. */
const PARTS: Record<string, string> = { feitas: "ja-fizemos", mapa: "onde-ja-estivemos" };
const newTrip = { label: "Nova viagem", form: <NewRow action={writeTrip} label="Criar" fields={<TripFields />} /> };

/** "Viagens", or, by its own address, the cities, "Onde já estivemos" or what every trip cost. `asked`: the part of the page that the address names; `order`: the one that "Quanto custou cada uma" opens in. */
export async function TripsView({ db, list, query, photos, map, asked, order }: { db: SupabaseClient; list: TripList; query: string; photos: boolean; map: RegionKind; asked: string; order: Order }) {
  if (list === "cidades") return photos ? <RoundView db={db} /> : <CitiesView db={db} query={query} />;
  if (list === "paises") return <VisitedView db={db} kind={map} />;
  if (asked === "custos") return <CostsView db={db} order={order} />;
  return <TripsPage db={db} asked={PARTS[asked]} />;
}

/** Whether this device sees a list of trips in cards. */
const inCards = async (of: Looked) => (await cookies()).get(CARDS_COOKIES[of])?.value === "1";

/** How large a photo of a trip is: that of the one trip that stands out, that of a card, whose screen says which copy, or the small one of a line. */
type Size = "hero" | "card" | "small";
/** The pictures of some trips, by what `readTripPhotos` says, with every link signed in one call. */
async function tripPictures(db: SupabaseClient, trips: Trip[], photoOf: Awaited<ReturnType<typeof readTripPhotos>>, sizeOf: (t: Trip) => Size) {
  const link = await photoLinks(
    db,
    trips.flatMap((t) => {
      const [{ cover }, size] = [photoOf(t.trip_id), sizeOf(t)];
      return !cover ? [] : size === "hero" ? cover.photo : size === "card" ? [cover.thumb, cover.photo] : cover.thumb;
    }),
  );
  return function pictureOf(t: Trip) {
    const [{ cover, city }, size] = [photoOf(t.trip_id), sizeOf(t)];
    const small = size === "small";
    return (
      <Picture
        src={cover ? link(size === "hero" ? cover.photo : cover.thumb) : null}
        large={cover && size === "card" ? link(cover.photo) : null}
        stand={tripStand(t.trip_id, city ?? undefined)}
        eager={size === "hero"}
        className={small ? "size-12 rounded-field desk:size-10" : "size-full"}
      />
    );
  };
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
  const [photoOf, spent, cards] = await Promise.all([readTripPhotos(db), readSpend(db), inCards("feitas")]);
  const picture = await tripPictures(db, trips, photoOf, (t) => (t === next ? "hero" : cards && t.status === "past" ? "card" : "small"));
  const rows: PastTrip[] = past.map((t) => {
    const cost = spent.get(t.trip_id);
    const [cities, dated] = [tripCities(t), t.starts_on !== null && t.ends_on !== null && rangeOfYear(t.starts_on, t.ends_on)];
    return {
      id: t.trip_id,
      href: tripPage(t.trip_id),
      starts_on: t.starts_on,
      title: t.title,
      meta: join(t.starts_on && t.ends_on && shortRange(t.starts_on, t.ends_on), cities),
      dated: cards ? dated || "" : join(dated, cities),
      cost: cost?.total ?? null,
      amount: cost ? formatMoney(cost.total) : null,
      picture: picture(t),
    };
  });

  const ahead = next ? (
    <NextTrip t={next} today={today} picture={picture(next)} />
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
                picture={picture(t)}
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
      <LinkBlock close title="Quanto custou cada uma" href={COSTS}>
        <p className="text-label font-normal text-muted">{linkedWords(trips.filter((t) => spent.has(t.trip_id)).length)}</p>
      </LinkBlock>
      <Been visited={visited} />
    </div>
  );
  const done =
    past.length > 0 ? (
      <div className="narrow:order-3">
        <Block id={PARTS.feitas} title="Já fizemos" count={counted(past.length, "viagem", "viagens")} close action={<ListOrCards of="feitas" cards={cards} />}>
          <PastTrips cards={cards} trips={rows} />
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

/** "Quanto custou cada uma", a page that "Viagens" leads to: every trip that has purchases, side by side. */
async function CostsView({ db, order }: { db: SupabaseClient; order: Order }) {
  const [trips, spent, loose, photoOf, cards] = await Promise.all([readTrips(db), readSpend(db), countLoose(db), readTripPhotos(db), inCards("custos")]);
  const of = new Map(trips.map((t) => [t.trip_id, t]));
  const page = (id: string) => tripPage(id, "custos");
  const rows = costRows(trips, spent);
  const picture = await tripPictures(db, rows.map((r) => of.get(r.trip.trip_id)!), photoOf, () => (cards ? "card" : "small"));
  return (
    <>
      <PageHead title="Quanto custou cada uma" back={<BackLink href={TRIPS}>Viagens</BackLink>} />
      <AllCosts
        rows={rows.map((r) => ({ ...r, href: page(r.trip.trip_id), picture: picture(of.get(r.trip.trip_id)!) }))}
        without={trips.flatMap((t) => (spent.has(t.trip_id) ? [] : { id: t.trip_id, title: t.title, href: page(t.trip_id) }))}
        loose={loose}
        cards={cards}
        first={order}
      />
    </>
  );
}
