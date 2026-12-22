import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type Booking,
  type City,
  type Country,
  type Stop,
  type Trip,
  bookingTimes,
  byGroup,
  rangeText,
  readBookings,
  readChecklist,
  readCities,
  readCountries,
  readStops,
  readTrips,
  tripDates,
  tripLabel,
  tripLength,
  tripState,
} from "@/lib/trips";
import { readCityRows, tipsLeft } from "@/lib/tips";
import { counted, isId } from "@/lib/text";
import { linkOf } from "@/lib/us";
import { BOOKING_KINDS, BRAZIL_STATES } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Badge } from "@/components/badge";
import { Block, DayMonth, Empty, Feature, MonthYear, Row, Rows } from "@/components/block";
import { Columns } from "@/components/page";
import { button, pill } from "@/components/button";
import { Fold } from "@/components/disclosure";
import { EditDialog } from "@/components/edit-dialog";
import { Icon } from "@/components/icons";
import { NoticeForm, type NoticeAction } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { Checklist, ChecklistProgress, CopyChecklist } from "./checklist";
import { CitiesView, EditCity, Notes, join } from "./cities";
import { deleteRow, deleteTrip, writeBooking, writeStop, writeTrip } from "./trip-actions";
import { CityChoice } from "./trip-fields";
import { VisitedView } from "./visited";

export const TRIP_LISTS = ["viagens", "cidades", "paises"] as const;
export type TripList = (typeof TRIP_LISTS)[number];

export async function TripsView({ db, list }: { db: SupabaseClient; list: TripList }) {
  if (list === "cidades") return <CitiesView db={db} />;
  if (list === "paises") {
    return (
      <>
        <BackLink href="/nos?ver=viagens">Todas as viagens</BackLink>
        <VisitedView db={db} />
      </>
    );
  }
  const trips = await readTrips(db);
  const past = trips.filter((t) => t.status === "past");
  const ahead = trips.filter((t) => t.status !== "past");
  const next = ahead.find((t) => t.status === "ongoing") ?? ahead.find((t) => t.status === "upcoming");
  const later = ahead.filter((t) => t !== next);
  const opens = { label: "Nova viagem", form: <NewRow action={writeTrip} label="Criar" fields={<TripFields />} /> };

  return (
    <Columns
      left={
        <>
          {next ? <NextTrip t={next} /> : null}
          {ahead.length === 0 ? (
            <Block title="Próxima viagem" opens={opens}>
              <Empty>{trips.length === 0 ? "Nenhuma viagem ainda." : "Nenhuma viagem pela frente."} Comece uma em “Nova viagem”.</Empty>
            </Block>
          ) : (
            <Block title={next ? "Depois" : "Viagens sem data"} count={later.length > 0 ? tripCount(later.length) : undefined} opens={opens}>
              {later.length === 0 ? <Empty>Nenhuma outra viagem pela frente.</Empty> : null}
              <Rows>
                {later.map((t) => (
                  <Row
                    key={t.trip_id}
                    roomy
                    href={tripPage(t)}
                    title={t.title}
                    meta={[t.status === "undated" ? null : join(tripDates(t), stateOf(t)), t.cities.join(", ")]}
                  />
                ))}
              </Rows>
            </Block>
          )}
        </>
      }
      right={
        <>
          {past.length > 0 ? (
            <Block title="Já aconteceram" count={tripCount(past.length)}>
              <Rows>
                {past.map((t) => (
                  <Row
                    key={t.trip_id}
                    roomy
                    lead={t.starts_on ? <MonthYear date={t.starts_on} /> : null}
                    href={tripPage(t)}
                    title={t.title}
                    meta={[tripDates(t), t.cities.join(", ")]}
                  />
                ))}
              </Rows>
            </Block>
          ) : null}
          <Block>
            <Rows>
              <Row roomy lead={<Icon name="pin" />} href="/nos?ver=viagens&lista=paises" title="Países e estados" meta="Onde já estivemos, no mapa" />
            </Rows>
          </Block>
        </>
      }
    />
  );
}

const tripPage = (t: Trip) => `/nos?ver=viagens&viagem=${t.trip_id}`;
const tripCount = (n: number) => counted(n, "viagem", "viagens");
const stateOf = (t: Trip) => (t.status === "ongoing" ? "em viagem" : tripState(t));
const CITIES_SHOWN = 6;

/** The trip under way, or the first one to come. */
function NextTrip({ t }: { t: Trip }) {
  const more = t.cities.length - CITIES_SHOWN;
  return (
    <Feature
      label={t.status === "ongoing" ? "Agora" : "Próxima viagem"}
      state={
        <Badge look="ink">
          <Icon name="calendar" size={16} className="text-accent" />
          {stateOf(t)}
        </Badge>
      }
      title={t.title}
      href={tripPage(t)}
      go="Abrir a viagem"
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

/** One trip: its checklist, its stops and its bookings. */
export async function TripView({ db, id }: { db: SupabaseClient; id: string }) {
  const back = <BackLink href="/nos?ver=viagens">Todas as viagens</BackLink>;
  const gone = (
    <>
      {back}
      <Empty>Essa viagem não existe mais.</Empty>
    </>
  );
  if (!isId(id)) return gone;
  const [trips, stops, bookings, items, cities, countries, figures] = await Promise.all([
    readTrips(db),
    readStops(db, id),
    readBookings(db, id),
    readChecklist(db, id),
    readCities(db),
    readCountries(db),
    readCityRows(db),
  ]);
  const t = trips.find((x) => x.trip_id === id);
  if (!t) return gone;
  const others = trips.filter((x) => x.trip_id !== id && x.checklist_total > 0);
  const lists = await Promise.all(others.map((x) => readChecklist(db, x.trip_id)));
  const sources = others.map((x, i) => ({ id: x.trip_id, label: tripLabel(x), groups: byGroup(lists[i]).map((g) => ({ name: g.name, count: g.items.length })) }));
  const stopForm = { trip: id, cities, countries };

  const jumps = [
    ["#checklist", `Checklist ${t.checklist_done}/${t.checklist_total}`],
    ["#paradas", `Paradas ${t.stops}`],
    ["#reservas", `Reservas ${t.bookings}`],
  ];

  return (
    <>
      {back}
      <Columns
        left={
          <>
            <Block title={t.title}>
              <p>
                {tripDates(t)}
                {t.status === "undated" ? null : <span className="font-bold"> · {tripState(t)}</span>}
              </p>
              {t.days !== null || t.countries.length > 0 ? <p className="text-meta text-muted">{join(tripLength(t), t.countries.join(", "))}</p> : null}
              {t.notes ? <p className="whitespace-pre-wrap wrap-anywhere">{t.notes}</p> : null}
              <nav aria-label="Partes da viagem" className="flex flex-wrap gap-2 pt-1">
                {jumps.map(([href, label]) => (
                  <a key={href} href={href} className={pill(false)}>
                    {label}
                  </a>
                ))}
              </nav>
              <div>
                <EditDialog
                  look="link"
                  title="Editar viagem"
                  action={writeTrip}
                  fields={<TripFields t={t} />}
                  remove={{ action: deleteTrip, id, also: "Apaga também as paradas, as reservas e o checklist." }}
                >
                  Editar a viagem
                </EditDialog>
              </div>
            </Block>

            <Block id="checklist" title="Checklist">
              <Checklist trip={id} groups={byGroup(items)} />
              {sources.length > 0 ? (
                <Fold label="Copiar de outra viagem">
                  <CopyChecklist trip={id} sources={sources} />
                </Fold>
              ) : null}
            </Block>

          </>
        }
        right={
          <>
            <Block id="paradas" title="Paradas" count={stops.length > 0 ? counted(stops.length, "parada", "paradas") : undefined} opens={{ label: "Nova parada", form: <NewRow action={writeStop} fields={<StopFields {...stopForm} />} /> }}>
              {stops.length === 0 ? <Empty>Nenhuma parada ainda. A primeira, em “Nova parada”, dá as datas da viagem.</Empty> : null}
              <Rows>
                {stops.map((s) => {
                  const city = cities.find((c) => c.id === s.city_id);
                  const country = countries.find((c) => c.code === city?.country_code);
                  return (
                    <Row
                      key={s.id}
                      id={`parada-${s.id}`}
                      roomy
                      lead={<DayMonth date={s.starts_on} />}
                      title={city?.name}
                      meta={[country?.name, rangeText(s.starts_on, s.ends_on)]}
                      edit={{
                        name: `Editar a parada: ${city?.name ?? ""}`,
                        title: "Editar parada",
                        action: writeStop,
                        fields: <StopFields {...stopForm} s={s} />,
                        remove: { action: deleteRow.bind(null, "trip_stops"), id: s.id },
                      }}
                    >
                      {s.notes ? <p className="pt-1 whitespace-pre-wrap">{s.notes}</p> : null}
                      {city?.notes ? <p className="pt-1 text-meta whitespace-pre-wrap text-muted">{city.notes}</p> : null}
                      <div className="flex flex-wrap gap-x-5">
                        <Link href={`/nos?ver=viagens&cidade=${s.city_id}&parada=${s.id}`} className={`first-letter:uppercase ${button.text}`}>
                          {tipsLeft(figures.find((c) => c.city_id === s.city_id)?.tips_want ?? 0)}
                        </Link>
                        {city ? <EditCity city={city} countries={countries} /> : null}
                      </div>
                    </Row>
                  );
                })}
              </Rows>
            </Block>

            <Block id="reservas" title="Reservas" count={bookings.length > 0 ? counted(bookings.length, "reserva", "reservas") : undefined} opens={{ label: "Nova reserva", form: <NewRow action={writeBooking} fields={<BookingFields trip={id} />} /> }}>
              {bookings.length === 0 ? <Empty>Nenhuma reserva ainda. Guarde voos, hotéis e ingressos em “Nova reserva”.</Empty> : null}
              <Rows>
                {bookings.map((b) => {
                  const link = linkOf(b.link);
                  const day = b.starts_at ?? b.ends_at;
                  return (
                    <Row
                      key={b.id}
                      roomy
                      lead={day ? <DayMonth date={day.slice(0, 10)} /> : <Icon name={b.kind} size={24} />}
                      title={b.title}
                      meta={[BOOKING_KINDS[b.kind], bookingTimes(b)]}
                      edit={{
                        name: `Editar a reserva: ${b.title}`,
                        title: "Editar reserva",
                        action: writeBooking,
                        fields: <BookingFields trip={id} b={b} />,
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
            </Block>
          </>
        }
      />
    </>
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
