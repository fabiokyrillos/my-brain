import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type Booking,
  type City,
  type Country,
  type Stop,
  type Trip,
  type Visited,
  bookingTimes,
  bookingsByStop,
  byGroup,
  firstCities,
  rangeText,
  readBookings,
  readChecklist,
  readCities,
  readCountries,
  readStops,
  readTrips,
  readVisited,
  tripCities,
  tripDates,
  tripLabel,
  tripLength,
  tripWhen,
  visitedPage,
} from "@/lib/trips";
import { readCovers } from "@/lib/covers";
import { formatMoney } from "@/lib/finance";
import { photoLinks } from "@/lib/photos";
import { readCityRows, tipsLeft } from "@/lib/tips";
import { countLoose, purchaseCount, readSpend } from "@/lib/trip-costs";
import { type CostOrder, TRIP_VIEWS, TRIP_VIEW_KEYS, type TripsViewKey, openingView, tripsHref } from "@/lib/trip-views";
import type { RegionKind } from "@/lib/regions";
import { counted, isId } from "@/lib/text";
import { linkOf } from "@/lib/us";
import { BOOKING_KINDS, BRAZIL_STATES } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Badge } from "@/components/badge";
import { Bar } from "@/components/bar";
import { Block, Empty, Feature, LinkBlock, Row, Rows } from "@/components/block";
import { Card, Cards } from "@/components/card";
import { PageHead } from "@/components/page";
import { button } from "@/components/button";
import { Columns } from "@/components/columns";
import { Fold } from "@/components/disclosure";
import { EditDialog } from "@/components/edit-dialog";
import { Icon } from "@/components/icons";
import { NoticeForm, type NoticeAction } from "@/components/notice-form";
import { Picture } from "@/components/picture";
import { RegionMap } from "@/components/region-map";
import { cityStand } from "@/components/stand";
import { Segments, Tabs } from "@/components/tabs";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { AllCosts } from "./all-costs";
import { Checklist, ChecklistProgress, CopyChecklist } from "./checklist";
import { CitiesView, Notes, cityOfStop, join } from "./cities";
import { Costs } from "./costs";
import { CoverHero, TRIP_STAND } from "./cover";
import { deleteRow, deleteTrip, writeBooking, writeStop, writeTrip } from "./trip-actions";
import { CityChoice } from "./trip-fields";
import { VisitedView } from "./visited";

export const TRIP_LISTS = ["viagens", "cidades", "paises"] as const;
export type TripList = (typeof TRIP_LISTS)[number];

/** "Viagens": four views of the trips, or, by its own address, the cities or "Onde já estivemos". `view`: null opens the one that has something to say. */
export async function TripsView({ db, list, query, map, view, order }: { db: SupabaseClient; list: TripList; query: string; map: RegionKind; view: TripsViewKey | null; order: CostOrder }) {
  if (list === "cidades") return <CitiesView db={db} query={query} />;
  if (list === "paises") return <VisitedView db={db} kind={map} />;
  const trips = await readTrips(db);
  const open = view ?? openingView(trips);
  return (
    <>
      <Segments label="Viagens" tabs={TRIP_VIEW_KEYS.map((v) => ({ href: tripsHref(v), label: TRIP_VIEWS[v], active: v === open }))} />
      {open === "proximas" ? <Ahead db={db} trips={trips} /> : null}
      {open === "feitas" ? <Past db={db} trips={trips} /> : null}
      {open === "custos" ? <Compared db={db} trips={trips} order={order} /> : null}
      {open === "mapa" ? <Been visited={await readVisited(db)} /> : null}
    </>
  );
}

const newTrip = { label: "Nova viagem", form: <NewRow action={writeTrip} label="Criar" fields={<TripFields />} /> };

/** The picture of each trip: the cover of the city it starts in, or what stands for it. The links are made in one call. */
async function tripPictures(db: SupabaseClient, trips: Trip[]) {
  const [firsts, covers] = await Promise.all([firstCities(db), readCovers(db)]);
  const coverOf = (t: Trip) => covers.get(firsts.get(t.trip_id)?.id ?? "");
  const link = await photoLinks(db, trips.flatMap((t) => coverOf(t)?.thumb ?? []));
  const picture = (t: Trip, on: "white" | "surface", className: string, eager = false) => {
    const [city, cover] = [firsts.get(t.trip_id), coverOf(t)];
    return <Picture src={cover ? link(cover.thumb) : null} stand={city ? cityStand(city) : TRIP_STAND} on={on} eager={eager} className={`shrink-0 rounded-field ${className}`} />;
  };
  return picture;
}

/** "Próximas": the trip under way or the next one, then the others ahead and those without a date. */
async function Ahead({ db, trips }: { db: SupabaseClient; trips: Trip[] }) {
  const ahead = trips.filter((t) => t.status !== "past");
  if (ahead.length === 0) {
    return (
      <Block title="Próxima viagem" opens={newTrip}>
        <Empty>{trips.length === 0 ? "Nenhuma viagem ainda." : "Nenhuma viagem pela frente."} Comece uma em “Nova viagem”.</Empty>
      </Block>
    );
  }
  const next = ahead.find((t) => t.status === "ongoing") ?? ahead.find((t) => t.status === "upcoming");
  const later = ahead.filter((t) => t !== next);
  const picture = await tripPictures(db, ahead);
  const others = (
    <Block plain title={next ? "Depois" : "Viagens sem data"} count={later.length > 0 ? tripCount(later.length) : undefined} opens={newTrip}>
      {later.length === 0 ? (
        <Empty>Nenhuma outra viagem pela frente.</Empty>
      ) : (
        <Cards one={Boolean(next)}>
          {later.map((t) => (
            <Card key={t.trip_id} href={tripPage(t.trip_id)} picture={picture(t, "white", "size-22")} title={t.title} lines={[tripDates(t), tripCities(t), t.status !== "undated" && tripWhen(t)]} />
          ))}
        </Cards>
      )}
    </Block>
  );
  return next ? <Columns left={<NextTrip t={next} picture={picture(next, "surface", "aspect-square w-30 max-w-full", true)} />} right={others} /> : others;
}

/** "Feitas": the trips that are over, newest first, each with what it cost when it has purchases. */
async function Past({ db, trips }: { db: SupabaseClient; trips: Trip[] }) {
  const past = trips.filter((t) => t.status === "past");
  const [picture, spent] = await Promise.all([tripPictures(db, past), readSpend(db)]);
  return (
    <Block plain title="Já aconteceram" count={past.length > 0 ? tripCount(past.length) : undefined} opens={newTrip}>
      {past.length === 0 ? (
        <Empty>{trips.length === 0 ? "Nenhuma viagem ainda. Comece uma em “Nova viagem”." : "Nenhuma viagem aconteceu ainda."}</Empty>
      ) : (
        <Cards>
          {past.map((t) => {
            const cost = spent.get(t.trip_id);
            return <Card key={t.trip_id} href={tripPage(t.trip_id)} picture={picture(t, "white", "size-22")} title={t.title} lines={[tripDates(t), tripCities(t)]} amount={cost && formatMoney(cost.total)} />;
          })}
        </Cards>
      )}
    </Block>
  );
}

async function Compared({ db, trips, order }: { db: SupabaseClient; trips: Trip[]; order: CostOrder }) {
  const [spent, loose] = await Promise.all([readSpend(db), countLoose(db)]);
  return <AllCosts trips={trips} spent={spent} loose={loose} order={order} page={(id) => tripPage(id, "custos")} />;
}

/** The way to "Onde já estivemos": the world in small, and how many countries and states. */
function Been({ visited }: { visited: Visited[] }) {
  const [countries, states] = (["country", "state"] as const).map((kind) => visited.filter((v) => v.kind === kind));
  const counts = [
    countries.length > 0 && counted(countries.length, "país", "países"),
    states.length > 0 && counted(states.length, "estado do Brasil", "estados do Brasil"),
  ].filter(Boolean);
  return (
    <LinkBlock title="Onde já estivemos" href={visitedPage()}>
      <div className="rounded-card bg-white p-2">
        <RegionMap kind="country" visited={countries.map((v) => v.code)} className="wide:h-104" />
      </div>
      <p className="font-bold">{counts.length > 0 ? counts.join(" · ") : "Nada marcado ainda"}</p>
    </LinkBlock>
  );
}

/** `subcategory`: the id of the one whose purchases "Custos" shows. */
const tripPage = (id: string, tab?: TripTab, subcategory?: string) =>
  `/nos?ver=viagens&viagem=${id}${tab && tab !== "geral" ? `&aba=${tab}` : ""}${subcategory ? `&subcategoria=${encodeURIComponent(subcategory)}` : ""}`;
const tripCount = (n: number) => counted(n, "viagem", "viagens");
const CITIES_SHOWN = 6;

/** The trip under way, or the first one to come. */
function NextTrip({ t, picture }: { t: Trip; picture: React.ReactNode }) {
  const more = t.cities.length - CITIES_SHOWN;
  return (
    <Feature
      label={t.status === "ongoing" ? "Agora" : "Próxima viagem"}
      state={
        <Badge look="ink">
          <Icon name="calendar" size={16} className="text-accent" />
          {tripWhen(t)}
        </Badge>
      }
      title={t.title}
      href={tripPage(t.trip_id)}
      go="Abrir a viagem"
      picture={picture}
    >
      <p className="first-letter:uppercase">{tripDates(t)}</p>
      {t.cities.length > 0 ? (
        <ul aria-label="Cidades" className="flex flex-wrap gap-2">
          {t.cities.slice(0, CITIES_SHOWN).map((c) => (
            <li key={c} className="max-w-full">
              <Badge look="name">{c}</Badge>
            </li>
          ))}
          {more > 0 ? (
            <li>
              <Badge look="name">+{more}</Badge>
            </li>
          ) : null}
        </ul>
      ) : null}
      {t.checklist_total > 0 ? <ChecklistProgress name="Checklist" done={t.checklist_done} total={t.checklist_total} /> : null}
    </Feature>
  );
}

export const TRIP_TABS = ["geral", "roteiro", "checklist", "custos"] as const;
export type TripTab = (typeof TRIP_TABS)[number];
const TAB_LABELS: Record<TripTab, string> = { geral: "Visão geral", roteiro: "Roteiro", checklist: "Checklist", custos: "Custos" };

/** One trip, with its own head and tabs in the place of those of Nós. `subcategory`: the one that the address names, for "Custos". */
export async function TripView({ db, id, tab, subcategory }: { db: SupabaseClient; id: string; tab: TripTab; subcategory: string }) {
  const trips = isId(id) ? await readTrips(db) : [];
  const t = trips.find((x) => x.trip_id === id);
  // The way back goes to the view that the trip is in: that of the costs, from its own.
  const back = <BackLink href={t ? tripsHref(tab === "custos" ? "custos" : openingView([t])) : "/nos?ver=viagens"}>Viagens</BackLink>;
  if (!t) {
    return (
      <>
        <PageHead title="Viagem" back={back} />
        <Empty>Essa viagem não existe mais.</Empty>
      </>
    );
  }
  return (
    <>
      <div className="flex flex-col gap-1">
        <PageHead
          title={t.title}
          back={back}
          edit={
            <EditDialog
              key={id}
              look="edit"
              name="Editar a viagem"
              title="Editar viagem"
              action={writeTrip}
              fields={<TripFields t={t} />}
              remove={{ action: deleteTrip, id, also: "Apaga também as paradas, as reservas e o checklist. As compras continuam em Finanças." }}
            />
          }
        />
        <p className="text-muted first-letter:uppercase">{tripDates(t)}</p>
      </div>
      <Tabs label="Partes da viagem" tabs={TRIP_TABS.map((x) => ({ href: tripPage(id, x), label: TAB_LABELS[x], active: x === tab }))} />
      {tab === "geral" ? <Overview db={db} t={t} /> : null}
      {tab === "roteiro" ? <Itinerary db={db} t={t} /> : null}
      {tab === "checklist" ? <Items db={db} t={t} others={trips.filter((x) => x.trip_id !== id && x.checklist_total > 0)} /> : null}
      {tab === "custos" ? <Costs db={db} t={t} trips={trips} asked={subcategory} page={(one) => tripPage(id, "custos", one)} /> : null}
    </>
  );
}

/** "Visão geral": where the trip goes, how far it is, and the ways to the rest of it. */
async function Overview({ db, t }: { db: SupabaseClient; t: Trip }) {
  const [stops, firsts, covers, figures, spent] = await Promise.all([readStops(db, t.trip_id), firstCities(db), readCovers(db), readCityRows(db), readSpend(db)]);
  const cost = spent.get(t.trip_id);
  const city = firsts.get(t.trip_id);
  const cover = city && covers.get(city.id);
  const link = await photoLinks(db, cover ? [cover.photo] : []);
  // A city with two stops is told of once, at the first.
  const toDo = stops
    .filter((s, i) => stops.findIndex((x) => x.city_id === s.city_id) === i)
    .flatMap((s) => figures.filter((c) => c.city_id === s.city_id && c.tips_want > 0).map((c) => ({ stop: s.id, ...c })));

  return (
    <Columns
      left={
        <>
          <CoverHero src={cover ? link(cover.photo) : null} stand={city ? cityStand(city) : TRIP_STAND} credit={cover?.credit} />
          <div className="flex flex-col gap-1">
            <p className="font-display text-title font-extrabold first-letter:uppercase">{tripWhen(t)}</p>
            <p className="first-letter:uppercase">{t.status === "undated" ? "A primeira parada dá as datas da viagem." : join(tripDates(t), tripLength(t))}</p>
            {t.countries.length > 0 ? <p className="text-meta text-muted">{t.countries.join(", ")}</p> : null}
          </div>
        </>
      }
      right={
        <>
          <Block>
            <Rows label="Partes da viagem">
              <Row
                roomy
                lead={<Icon name="pin" />}
                href={tripPage(t.trip_id, "roteiro")}
                title="Roteiro"
                meta={t.stops + t.bookings === 0 ? "Nenhuma parada ainda" : join(t.stops > 0 && counted(t.cities.length, "cidade", "cidades"), t.bookings > 0 && counted(t.bookings, "reserva", "reservas"))}
              />
              <Row
                roomy
                lead={<Icon name="entries" />}
                href={tripPage(t.trip_id, "checklist")}
                title="Checklist"
                meta={t.checklist_total === 0 ? "Nada na lista ainda" : t.checklist_done === t.checklist_total ? "Tudo feito" : `${t.checklist_done} de ${t.checklist_total}`}
              >
                {t.checklist_total > 0 ? (
                  <span className="pt-1.5">
                    <Bar thin done={t.checklist_done} total={t.checklist_total} />
                  </span>
                ) : null}
              </Row>
              <Row
                roomy
                lead={<Icon name="money" />}
                href={tripPage(t.trip_id, "custos")}
                title="Custos"
                meta={cost ? join(formatMoney(cost.total), purchaseCount(cost.purchases)) : "Nenhuma compra ainda"}
              />
              {toDo.map((c) => (
                <Row key={c.city_id} roomy lead={<Icon name="city" />} href={cityOfStop(c.city_id, c.stop, "geral")} title={`${c.name}: ${tipsLeft(c.tips_want)}`} />
              ))}
            </Rows>
          </Block>
          {t.notes ? (
            <Block title="Notas">
              <p className="whitespace-pre-wrap wrap-anywhere">{t.notes}</p>
            </Block>
          ) : null}
        </>
      }
    />
  );
}

/** "Roteiro": the stops in order, each with its bookings, then the bookings outside all of them. */
async function Itinerary({ db, t }: { db: SupabaseClient; t: Trip }) {
  const id = t.trip_id;
  const [stops, bookings, cities, countries, figures] = await Promise.all([readStops(db, id), readBookings(db, id), readCities(db), readCountries(db), readCityRows(db)]);
  const form = { trip: id, cities, countries };
  const { of, rest } = bookingsByStop(stops, bookings);

  return (
    <Block
      plain
      title="Paradas"
      count={t.stops > 0 ? counted(t.stops, "parada", "paradas") : undefined}
      opens={[
        { label: "Nova parada", form: <NewRow action={writeStop} fields={<StopFields {...form} />} /> },
        { label: "Nova reserva", form: <NewRow action={writeBooking} fields={<BookingFields trip={id} />} /> },
      ]}
    >
      {stops.length === 0 ? <Empty>Nenhuma parada ainda. A primeira, em “Nova parada”, dá as datas da viagem.</Empty> : null}
      <ol className="grid gap-3 wide:grid-cols-2 wide:items-start">
        {stops.map((s) => {
          const city = cities.find((c) => c.id === s.city_id);
          const name = city?.name ?? "";
          const left = figures.find((c) => c.city_id === s.city_id)?.tips_want ?? 0;
          return (
            <li key={s.id} className="min-w-0">
              <Block
                id={`parada-${s.id}`}
                title={name}
                action={
                  <EditDialog
                    look="edit"
                    name={`Editar a parada: ${name}`}
                    title="Editar parada"
                    action={writeStop}
                    fields={<StopFields {...form} s={s} />}
                    remove={{ action: deleteRow.bind(null, "trip_stops"), id: s.id }}
                  />
                }
              >
                <p className="text-label text-muted">{join(rangeText(s.starts_on, s.ends_on), countries.find((c) => c.code === city?.country_code)?.name)}</p>
                {s.notes ? <p className="whitespace-pre-wrap wrap-anywhere">{s.notes}</p> : null}
                {city?.notes ? <p className="text-meta whitespace-pre-wrap wrap-anywhere text-muted">{city.notes}</p> : null}
                <Bookings trip={id} list={of(s)} />
                <div className="flex flex-wrap items-center gap-x-3">
                  <Link href={cityOfStop(s.city_id, s.id)} className={button.text}>
                    Dicas da cidade
                  </Link>
                  {left > 0 ? <span className="text-meta text-muted">{left} a fazer</span> : null}
                </div>
              </Block>
            </li>
          );
        })}
      </ol>
      {rest.length > 0 ? (
        <Block title={stops.length > 0 ? "Fora das paradas" : "Reservas"} count={counted(rest.length, "reserva", "reservas")}>
          <Bookings trip={id} list={rest} />
        </Block>
      ) : null}
    </Block>
  );
}

/** Bookings by time, each with the icon of its kind. */
function Bookings({ trip, list }: { trip: string; list: Booking[] }) {
  if (list.length === 0) return null;
  return (
    <Rows label="Reservas">
      {list.map((b) => {
        const link = linkOf(b.link);
        return (
          <Row
            key={b.id}
            roomy
            lead={<Icon name={b.kind} size={24} />}
            title={b.title}
            meta={[BOOKING_KINDS[b.kind], bookingTimes(b)]}
            edit={{
              name: `Editar a reserva: ${b.title}`,
              title: "Editar reserva",
              action: writeBooking,
              fields: <BookingFields trip={trip} b={b} />,
              remove: { action: deleteRow.bind(null, "trip_bookings"), id: b.id },
            }}
          >
            {b.location ? <span className="text-meta text-muted">{b.location}</span> : null}
            {b.confirmation_code ? <span className="text-meta">Código: {b.confirmation_code}</span> : null}
            {b.notes ? <p className="pt-1 whitespace-pre-wrap">{b.notes}</p> : null}
            {link ? (
              <a href={link} target="_blank" rel="noopener noreferrer" className={`self-start ${button.text}`}>
                Abrir o link
              </a>
            ) : null}
          </Row>
        );
      })}
    </Rows>
  );
}

/** "Checklist": its groups, and the copy from another trip. */
async function Items({ db, t, others }: { db: SupabaseClient; t: Trip; others: Trip[] }) {
  const [items, ...lists] = await Promise.all([t, ...others].map((x) => readChecklist(db, x.trip_id)));
  const sources = others.map((x, i) => ({ id: x.trip_id, label: tripLabel(x), groups: byGroup(lists[i]).map((g) => ({ name: g.name, count: g.items.length })) }));
  return (
    <Block title="Checklist">
      <Checklist trip={t.trip_id} groups={byGroup(items)} done={t.checklist_done} total={t.checklist_total} />
      {sources.length > 0 ? (
        <Fold label="Copiar de outra viagem" less="Fechar">
          <CopyChecklist trip={t.trip_id} sources={sources} />
        </Fold>
      ) : null}
    </Block>
  );
}

function NewRow({ action, label = "Adicionar", fields }: { action: NoticeAction; label?: string; fields: React.ReactNode }) {
  return (
    <NoticeForm action={action} submit={<SubmitButton className="self-end">{label}</SubmitButton>}>
      {fields}
    </NoticeForm>
  );
}

function TripFields({ t }: { t?: Trip }) {
  return (
    <>
      <input type="hidden" name="id" value={t?.trip_id ?? ""} />
      <Field label="Título">
        <input data-focus={t ? undefined : ""} name="title" defaultValue={t?.title} required maxLength={120} className={inputClass} />
      </Field>
      <Notes value={t?.notes} />
    </>
  );
}

function StopFields({ trip, cities, countries, s }: { trip: string; cities: City[]; countries: Country[]; s?: Stop }) {
  const label = (c: City) => join(c.name, c.state_code && BRAZIL_STATES[c.state_code], countries.find((x) => x.code === c.country_code)?.name);
  return (
    <>
      <input type="hidden" name="trip_id" value={trip} />
      <input type="hidden" name="id" value={s?.id ?? ""} />
      <CityChoice cities={cities.map((c) => ({ id: c.id, label: label(c) }))} countries={countries} saved={s?.city_id} />
      <div className={pairClass}>
        <Field label="Primeiro dia">
          <input type="date" name="starts_on" defaultValue={s?.starts_on} required className={inputClass} />
        </Field>
        <Field label="Último dia">
          <input type="date" name="ends_on" defaultValue={s?.ends_on} required className={inputClass} />
        </Field>
      </div>
      <Notes value={s?.notes} />
    </>
  );
}

function BookingFields({ trip, b }: { trip: string; b?: Booking }) {
  const text = (name: "location" | "confirmation_code" | "link", label: string, maxLength: number) => (
    <Field label={label}>
      <input name={name} defaultValue={b?.[name] ?? ""} maxLength={maxLength} autoCapitalize={name === "location" ? undefined : "none"} className={inputClass} />
    </Field>
  );
  return (
    <>
      <input type="hidden" name="trip_id" value={trip} />
      <input type="hidden" name="id" value={b?.id ?? ""} />
      <div className={pairClass}>
        <Field label="Tipo">
          <Select name="kind" options={BOOKING_KINDS} value={b?.kind ?? "flight"} />
        </Field>
        <Field label="Título">
          <input name="title" defaultValue={b?.title} required maxLength={160} className={inputClass} />
        </Field>
        <Field label="Começo (hora local)">
          <input type="datetime-local" name="starts_at" defaultValue={b?.starts_at?.slice(0, 16)} className={inputClass} />
        </Field>
        <Field label="Fim (hora local)">
          <input type="datetime-local" name="ends_at" defaultValue={b?.ends_at?.slice(0, 16)} className={inputClass} />
        </Field>
        {text("location", "Local (opcional)", 200)}
        {text("confirmation_code", "Código da reserva (opcional)", 80)}
        {text("link", "Link (opcional)", 1000)}
      </div>
      <Notes value={b?.notes} />
    </>
  );
}
