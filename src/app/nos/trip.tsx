import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { firstTipPhotos } from "@/lib/covers";
import { formatMoney, uncut } from "@/lib/finance";
import { houseToday, readMembers } from "@/lib/house";
import { dayInFull, dayInShort, signature } from "@/lib/moments";
import { photoLinks } from "@/lib/photos";
import type { Session } from "@/lib/session";
import { counted, isId } from "@/lib/text";
import { addDays, shortDay } from "@/lib/time";
import { type Tip, readCityRows, readTips, tipsLeft } from "@/lib/tips";
import { howMany } from "@/lib/album";
import { ALBUM, TAB_LABELS, TRIPS, type TripTab, tripPage } from "@/lib/trip-address";
import { albumFiles, albumPhotos, readAlbum } from "@/lib/trip-album";
import { type Spend, purchaseCount, readSpend, toCome } from "@/lib/trip-costs";
import { isByCity, readCitySpend, restWords } from "@/lib/trip-parts";
import { bookingsOn, codeInSight, farWords, momentDay, mustSeeFirst, nextBookings, nextWhen, nightsText, onePerCity, plainRange, stopsOn, timeline } from "@/lib/trip-days";
import { type Trip, byGroup, readBookings, readChecklist, readCities, readCountries, readStops, readTripPhotos, readTrips, sharedCities, tripDates, tripLabel, tripLength } from "@/lib/trips";
import { formatRating, linkOf, momentsBetween, placeLabel, visitsBetween } from "@/lib/us";
import { yearHref } from "@/lib/year-review";
import { BackLink } from "@/components/back-link";
import { Badge } from "@/components/badge";
import { Block, DayMonth, Empty, LinkBlock, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { type Part, Placed } from "@/components/columns";
import { CoverPhoto, PhotoCredit } from "@/components/cover-photo";
import { EditDialog } from "@/components/edit-dialog";
import { Icon } from "@/components/icons";
import { PageHead } from "@/components/page";
import { Paper } from "@/components/paper";
import { PhotoHead } from "@/components/photo-head";
import { Picture } from "@/components/picture";
import { Opener } from "@/components/sheet";
import { PHOTO_STAND, cityStand } from "@/components/stand";
import { Tick } from "@/components/tick";
import { AlbumHead } from "../heads";
import { TripTabs } from "../views";
import { AddToAlbum, Album, WholeAlbum } from "./album";
import { Checklist, CopyChecklist } from "./checklist";
import { cityOfStop, tipFacts, tipPage } from "./cities";
import { Costs } from "./costs";
import { tripStand } from "./cover";
import { Itinerary, KindIcon, type StopLine } from "./itinerary";
import { MomentFields } from "./moment-fields";
import { placeHref } from "./places";
import { deleteTrip, writeTrip } from "./trip-actions";
import { type Booked, TripFields, bookingEdit, join } from "./trip-forms";
import { KeepMoment, TripPapers } from "./trip-moments";
import { TripPhoto, type TripPhotoNow } from "./trip-photo";

/** How many tips, and how many papers, a part of "Resumo" shows. */
const [TIPS, PAPERS] = [5, 4];

/** One trip, with its own head and tabs in the place of those of Nós. `only`: the subcategory and the city that the address names, for "Custos". */
export async function TripView({ session, id, tab, only }: { session: Session; id: string; tab: TripTab | typeof ALBUM; only: { subcategory: string; city: string } }) {
  const db = session.supabase;
  const trips = isId(id) ? await readTrips(db) : [];
  const t = trips.find((x) => x.trip_id === id);
  const back = <BackLink href={TRIPS}>Viagens</BackLink>;
  if (!t) {
    return (
      <>
        <PageHead title="Viagem" back={back} />
        <Empty>Essa viagem não existe mais.</Empty>
      </>
    );
  }
  if (tab === ALBUM) {
    const album = await readAlbum(db, id);
    const photos = albumPhotos(album, await photoLinks(db, albumFiles(album)));
    return (
      <>
        <AlbumHead trip={id} title={t.title} line={`${t.title} · ${howMany(photos.length)}`} />
        <WholeAlbum trip={id} of={t.title} photos={photos} />
      </>
    );
  }
  const edit = (
    <EditDialog
      key={id}
      look="edit"
      dock="more"
      name="Editar a viagem"
      title="Editar viagem"
      action={writeTrip}
      fields={<TripFields t={t} />}
      remove={{ action: deleteTrip, id, also: "Apaga também as paradas, as reservas, o checklist e as fotos desta viagem. As compras continuam em Finanças." }}
    />
  );
  if (tab === "geral") return <Overview session={session} t={t} back={back} edit={edit} />;
  return (
    <>
      <PageHead title={t.title} back={back} part={{ label: TAB_LABELS[tab], href: tripPage(id) }} edit={edit} />
      <TripTabs />
      {tab === "roteiro" ? <Itinerary {...await itineraryOf(db, t)} {...await citiesCost(db, t)} /> : null}
      {tab === "checklist" ? <Items db={db} t={t} others={trips.filter((x) => x.trip_id !== id && x.checklist_total > 0)} /> : null}
      {tab === "custos" ? <Costs db={db} t={t} trips={trips} asked={only} page={(one) => tripPage(id, "custos", one)} /> : null}
    </>
  );
}

/** All that "Roteiro" is made of. `tab`: where the way back from the tips of a city leads. */
async function itineraryOf(db: SupabaseClient, t: Trip, tab = "") {
  const id = t.trip_id;
  const [stops, bookings, cities, countries, figures] = await Promise.all([readStops(db, id), readBookings(db, id), readCities(db), readCountries(db), readCityRows(db)]);
  const lines = stops.map((s): StopLine => {
    const city = cities.find((c) => c.id === s.city_id);
    return {
      ...s,
      city: city?.name ?? "",
      country: countries.find((c) => c.code === city?.country_code)?.name ?? null,
      about: city?.notes ?? null,
      left: figures.find((c) => c.city_id === s.city_id)?.tips_want ?? 0,
      tips: cityOfStop(s.city_id, s.id, tab),
    };
  });
  return {
    trip: id,
    stops: lines,
    bookings: bookings.map((b): Booked => ({ ...b, href: linkOf(b.link) })),
    cities: cities.map(({ id, name, country_code, state_code }) => ({ id, name, country_code, state_code })),
    countries,
    today: houseToday(),
  };
}

/** What "Roteiro" says of the cost of each city, in its own tab and only of a trip of two or more. */
async function citiesCost(db: SupabaseClient, t: Trip) {
  if (!isByCity(t)) return {};
  const spend = await readCitySpend(db, t.trip_id);
  const costs = (city?: string) => tripPage(t.trip_id, "custos", city ? { city } : undefined);
  const spent = Object.fromEntries(spend.flatMap((s) => (s.city_id ? [[s.city_id, { amount: formatMoney(s.total), href: costs(s.city_id) }]] : [])));
  const rest = restWords(spend, uncut);
  return { spent, rest: rest ? { words: rest, href: costs() } : null };
}

/** "Checklist", and the copy from another trip. */
async function Items({ db, t, others }: { db: SupabaseClient; t: Trip; others: Trip[] }) {
  const [items, ...lists] = await Promise.all([t, ...others].map((x) => readChecklist(db, x.trip_id)));
  const sources = others.map((x, i) => ({ id: x.trip_id, label: tripLabel(x), groups: byGroup(lists[i]).map((g) => ({ name: g.name, count: g.items.length })) }));
  return (
    <Checklist trip={t.trip_id} groups={byGroup(items)} done={t.checklist_done} total={t.checklist_total}>
      {sources.length > 0 ? (
        <Opener menu fields look="tonal" dock="more" label="Copiar de outra viagem">
          <CopyChecklist trip={t.trip_id} sources={sources} />
        </Opener>
      ) : null}
    </Checklist>
  );
}

/** The tips of some stops, with the city of each. */
type Found = Tip & { stop: StopLine };

/**
 * "Resumo": what the trip asks for now. Before it, what is left to do; while it goes on, what there is today and what comes
 * next; once it is over, its moments. What has nothing is not there. On a computer it has the whole of "Roteiro" and of
 * "Checklist" too, the same ones as their tabs.
 */
async function Overview({ session, t, back, edit }: { session: Session; t: Trip; back: React.ReactNode; edit: React.ReactNode }) {
  const db = session.supabase;
  const id = t.trip_id;
  const [ongoing, past] = [t.status === "ongoing", t.status === "past"];
  const today = houseToday();
  // Its first and its last day, while there are moments to look for.
  const days = (ongoing || past) && t.starts_on && t.ends_on ? { from: t.starts_on, to: t.ends_on } : null;
  const plan = itineraryOf(db, t, "geral");
  /** The cities whose tips are told: those of today, and once it is over all of them. */
  const told = plan.then(({ stops }) => onePerCity(ongoing ? stopsOn(stops, today) : past ? stops : []));
  const [{ stops, bookings, ...form }, items, spent, photoOf, shared, here, tips, photos, moments, visits, members, album] = await Promise.all([
    plan,
    past ? [] : readChecklist(db, id),
    readSpend(db),
    readTripPhotos(db),
    past ? sharedCities(db) : new Set<string>(),
    told,
    told.then(async (all) => (await Promise.all(all.map(async (stop) => (await readTips(db, stop.city_id)).map((tip): Found => ({ ...tip, stop }))))).flat()),
    told.then(async (all) => new Map((await Promise.all(all.map((stop) => firstTipPhotos(db, stop.city_id)))).flatMap((first) => [...first]))),
    days ? momentsBetween(db, days.from, days.to) : [],
    past && days ? visitsBetween(db, days.from, days.to) : [],
    days ? readMembers(db) : [],
    readAlbum(db, id),
  ]);
  const { cover, own: ours, city, cityCover } = photoOf(id);
  const wanted = mustSeeFirst(tips.filter((x) => x.status === "want")).slice(0, TIPS);
  const done = tips.filter((x) => x.status === "done");
  const own = done.filter((x) => !shared.has(x.stop.city_id)).slice(0, TIPS);
  const others = here.filter((s) => shared.has(s.city_id)).map((s) => ({ s, tips: done.filter((x) => x.stop.city_id === s.city_id).slice(0, TIPS) })).filter((x) => x.tips.length > 0);
  const shown = [...wanted, ...own, ...others.flatMap((x) => x.tips)].map((x) => photos.get(x.tip_id));
  const link = await photoLinks(db, [cover?.photo, cover?.thumb, ...shown, ...albumFiles(album)].filter((p) => p !== undefined));

  const cityName = stops[0]?.city ?? "";
  const src = cover ? link(cover.photo) : null;
  const stand = tripStand(id, city ?? undefined);
  const now: TripPhotoNow = { trip: id, src: cover ? link(cover.thumb) : null, own: ours, stand, city: city && { id: city.id, name: cityName, has: cityCover !== null, stand: cityStand(city) } };
  const head = (
    <PhotoHead
      title={t.title}
      back={back}
      edit={
        <>
          {edit}
          <TripPhoto now={now} />
          {ongoing || past ? null : <AddToAlbum trip={id} count={album.length} />}
        </>
      }
      photo={src && cover ? { src, opens: <CoverPhoto src={src} of={ours ? t.title : `${cityName} · capa da cidade`} credit={cover.credit} />, credit: cover.credit ? <PhotoCredit credit={cover.credit} /> : null } : null}
      stand={stand}
      state={<Badge look="sun">{farWords(t, today)}</Badge>}
      lines={[t.starts_on && t.ends_on ? join(past ? plainRange(t.starts_on, t.ends_on) : tripDates(t), tripLength(t), t.countries.join(", ")) : "a primeira parada dá as datas da viagem."]}
      under={
        cover ? null : (
          <div className="flex flex-wrap items-center gap-x-3 pt-1">
            <p className="text-label text-muted">Sem foto ainda.</p>
            <TripPhoto here now={now} />
          </div>
        )
      }
    />
  );

  const photosOf = <Album trip={id} of={t.title} photos={albumPhotos(album, link)} />;
  const cost = Cost({ t, spent: spent.get(id) });
  const notes = t.notes ? (
    <Block on="paper" title="Notas">
      <p className="whitespace-pre-wrap wrap-anywhere">{t.notes}</p>
    </Block>
  ) : null;
  const itinerary = <Itinerary {...form} stops={stops} bookings={bookings} within={{ first: !ongoing, tips: ongoing }} />;
  const checklist = <Checklist trip={id} groups={byGroup(items)} done={t.checklist_done} total={t.checklist_total} brief={{ href: tripPage(id, "checklist"), invites: !ongoing }} />;
  /** Whether a phone has something of it to show. */
  const asks = items.length > 0 ? items.some((i) => !i.is_done) : !ongoing;
  const list: Part = { key: "list", only: asks ? undefined : "desk", is: checklist };
  const keep = days ? (
    <KeepMoment days={days} pill={ongoing}>
      <MomentFields members={members} year={Number(days.from.slice(0, 4))} userId={session.userId} day={momentDay(t, today) ?? today} />
    </KeepMoment>
  ) : null;
  const papers =
    days && (moments.length > 0 || past) ? (
      <Block title="Momentos" count={moments.length > 0 ? counted(moments.length, "momento", "momentos") : undefined}>
        {moments.length > 0 ? (
          <TripPapers
            first={PAPERS}
            papers={moments.map((m, i) => ({
              id: m.id,
              paper: <Paper size="small" position={i} words={{ id: m.id, title: m.title, body: m.body, full: dayInFull(m.happened_on), short: `${dayInShort(m.happened_on).split(",")[0]}, ${shortDay(m.happened_on)}`, by: signature(members, m.marked_by) }} />,
            }))}
          />
        ) : (
          <p className="text-muted">O que valeu a pena nesta viagem?</p>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          {past ? keep : null}
          {moments.length > 0
            ? [...new Set([days.from, days.to].map((d) => d.slice(0, 4)))].map((year, _, years) => (
                <Link key={year} href={yearHref(Number(year))} className={button.tonal}>
                  {years.length > 1 ? `Ver em ${year}` : "Ver no ano"}
                </Link>
              ))
            : null}
        </div>
      </Block>
    ) : null;
  const tipRow = (x: Found, before: React.ReactNode) => (
    <Row
      key={x.tip_id}
      roomy
      lead={before}
      href={tipPage(x, { stop: x.stop.id, tab: "geral" })}
      title={x.title}
      meta={[here.length > 1 && ongoing ? x.stop.city : null, tipFacts({ ...x, status: "want" })]}
      trail={x.photos > 0 ? <Picture src={photos.has(x.tip_id) ? link(photos.get(x.tip_id)!) : null} stand={PHOTO_STAND} className="size-14 rounded-field" /> : null}
    />
  );

  /** In the order of a phone; `tall`: what has a column of its own on a computer. */
  let parts: Part[];
  if (past) {
    parts = [
      {
        key: "papers",
        tall: 1,
        is: (
          <>
            {photosOf}
            {papers}
          </>
        ),
      },
      { key: "cost", is: cost },
      { key: "passed", tall: 2, is: Passed({ t, stops, bookings }) },
      {
        key: "places",
        is:
          visits.length > 0 ? (
            <Block title="Lugares" count={counted(visits.length, "visita", "visitas")}>
              <Rows label="Lugares">
                {visits.map((v) => (
                  <Row key={v.id} alike href={placeHref(v.place_id)} lead={<DayMonth date={v.visited_on} />} title={placeLabel(v.places)} trail={v.rating === null ? null : <Badge>{formatRating(v.rating)}</Badge>} />
                ))}
              </Rows>
            </Block>
          ) : null,
      },
      { key: "own", is: own.length > 0 ? <Block title="O que fizeram">{<Rows label="O que fizeram">{own.map((x) => tipRow(x, null))}</Rows>}</Block> : null },
      ...others.map((x) => ({
        key: x.s.city_id,
        is: (
          <Block title={`Feitas em ${x.s.city}`}>
            <Rows label={`Feitas em ${x.s.city}`}>{x.tips.map((tip) => tipRow(tip, null))}</Rows>
          </Block>
        ),
      })),
      { key: "notes", is: notes },
    ];
  } else if (ongoing) {
    const began = stops.filter((s) => s.starts_on === today);
    const on = here.length > 0 ? bookingsOn(bookings, today) : [];
    const next = nextBookings(bookings, here.length > 0 ? addDays(today, 1) : today);
    const now =
      (here.length > 0 && began.length + on.length > 0) || wanted.length > 0 || next.length > 0 ? (
        <>
          {here.length > 0 && began.length + on.length > 0 ? (
            <Block title="Hoje" count={`${dayInShort(today).split(",")[0]}, ${shortDay(today)}`}>
              <Rows label="Hoje">
                {began.map((s) => (
                  <Row key={s.id} lead={<Icon name="pin" size={22} />} title={<span className="font-semibold">{s.city}</span>} meta={join("a parada começa hoje", nightsText(s))} />
                ))}
                {on.map(({ booking: b, when }) => (
                  <BookingRow key={b.id} trip={id} b={b} when={when} code />
                ))}
              </Rows>
            </Block>
          ) : null}
          {wanted.length > 0 ? (
            <Block title={`Dá para fazer em ${here.map((s) => s.city).join(" e ")}`}>
              <Rows label="Dá para fazer">{wanted.map((x) => tipRow(x, <Tick kind="tip" id={x.tip_id} title={x.title} />))}</Rows>
              <div className="flex flex-wrap gap-2">
                {here
                  .filter((s) => s.left > 0)
                  .map((s) => (
                    <Link key={s.id} href={s.tips} className={button.tonal}>
                      {s.left === 1 ? "Ver a dica" : `Ver as ${s.left} dicas`}
                      {here.length > 1 ? ` de ${s.city}` : ""}
                    </Link>
                  ))}
              </div>
            </Block>
          ) : null}
          {next.length > 0 ? (
            <Block title="Em seguida">
              <Rows label="Em seguida">
                {next.map((b) => (
                  <BookingRow key={b.id} trip={id} b={b} when={nextWhen(b, today)} code={codeInSight(b, today)} />
                ))}
              </Rows>
            </Block>
          ) : null}
        </>
      ) : null;
    parts = [
      {
        key: "now",
        tall: 1,
        is: (
          <>
            {now}
            {photosOf}
          </>
        ),
      },
      list,
      { key: "papers", is: papers },
      { key: "cost", is: cost },
      { key: "notes", is: notes },
      { key: "plan", tall: 2, only: "desk", is: itinerary },
    ];
  } else {
    parts = [{ ...list, tall: 2 }, { key: "plan", tall: 1, is: itinerary }, { key: "photos", is: album.length > 0 ? photosOf : null }, { key: "cost", is: cost }, { key: "todo", is: ToDo({ stops }) }, { key: "notes", is: notes }];
  }

  return (
    <>
      {head}
      <TripTabs />
      {ongoing ? keep : null}
      <Placed three parts={parts} />
    </>
  );
}

/** A booking of today, or of the next days: pressed, it opens with all that is kept of it. `code`: said in its line. */
function BookingRow({ trip, b, when, code }: { trip: string; b: Booked; when: string; code: boolean }) {
  return (
    <Row
      alike="whole"
      lead={<KindIcon kind={b.kind} />}
      title={b.title}
      meta={join(b.location, code && b.confirmation_code && `código ${b.confirmation_code}`) || null}
      trail={<span className="text-label">{when}</span>}
      edit={{ ...bookingEdit(trip, b), look: "line" }}
    />
  );
}

/** What the trip cost, as `trip_spend` says: before it, what is still to fall due; then, how many purchases. */
function Cost({ t, spent }: { t: Trip; spent?: Spend }) {
  if (!spent) return null;
  const coming = toCome(spent);
  const ahead = t.status === "upcoming" || t.status === "undated";
  return (
    <LinkBlock close title="Custos" href={tripPage(t.trip_id, "custos")}>
      <p className="font-display text-title-1 font-extrabold">{formatMoney(spent.total)}</p>
      <p className="text-label font-normal text-muted">{ahead && coming > 0 ? `${formatMoney(coming)} ainda a vencer` : purchaseCount(spent.purchases)}</p>
    </LinkBlock>
  );
}

/** How many tips there are to do in each city. */
function ToDo({ stops }: { stops: StopLine[] }) {
  const cities = onePerCity(stops).filter((s) => s.left > 0);
  if (cities.length === 0) return null;
  return (
    <Block title="Dicas">
      <Rows label="Dicas">
        {cities.map((s) => (
          <Row key={s.city_id} href={s.tips} title={<span className="font-semibold">{s.city}</span>} trail={<span className="text-label text-muted">{tipsLeft(s.left)}</span>} />
        ))}
      </Rows>
    </Block>
  );
}

/** "Por onde passaram": the stops, and where they slept in each when it is known. */
function Passed({ t, stops, bookings }: { t: Trip; stops: StopLine[]; bookings: Booked[] }) {
  if (stops.length === 0) return null;
  const several = t.countries.length > 1;
  return (
    <Block
      title="Por onde passaram"
      action={
        <Link href={tripPage(t.trip_id, "roteiro")} className={button.tonal}>
          Roteiro
        </Link>
      }
    >
      <Rows label="Por onde passaram">
        {timeline(stops, bookings).line.flatMap(({ stop: s, bookings: own }) =>
          s ? (
            <Row
              key={s.id}
              lead={<DayMonth date={s.starts_on} />}
              title={<span className="font-semibold">{s.city}</span>}
              meta={join(several && s.country, ...own.filter((b) => b.kind === "lodging").map((b) => b.title)) || null}
              trail={nightsText(s) ? <span className="text-meta text-muted">{nightsText(s)}</span> : null}
            />
          ) : (
            []
          ),
        )}
      </Rows>
    </Block>
  );
}
