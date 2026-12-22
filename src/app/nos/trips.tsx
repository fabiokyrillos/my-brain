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
import { isId } from "@/lib/text";
import { linkOf } from "@/lib/us";
import { BOOKING_KINDS, BRAZIL_STATES } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Block, DayMonth, Empty, Row, Rows } from "@/components/block";
import { Columns } from "@/components/page";
import { button, pill } from "@/components/button";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/disclosure";
import { Icon } from "@/components/icons";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { Checklist, CopyChecklist } from "./checklist";
import { CitiesView, CityForm, Notes, join } from "./cities";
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
  const page = (t: Trip) => `/nos?ver=viagens&viagem=${t.trip_id}`;

  return (
    <>
      <Block
        title="Viagens"
        action={
          <Link href="/nos?ver=viagens&lista=paises" className={button.text}>
            Países e estados
          </Link>
        }
      >
        {ahead.length === 0 ? <Empty>{trips.length === 0 ? "Nenhuma viagem ainda." : "Nenhuma viagem pela frente."} Comece uma em “Nova viagem”.</Empty> : null}
        <Rows>
          {ahead.map((t) => (
            <Row
              key={t.trip_id}
              href={page(t)}
              title={<span className="font-bold">{t.title}</span>}
              meta={
                <>
                  {tripDates(t)}
                  {t.status === "undated" ? null : <span className="font-bold text-ink"> · {tripState(t)}</span>}
                </>
              }
            >
              {t.cities.length > 0 ? <span className="text-meta text-muted">{t.cities.join(", ")}</span> : null}
            </Row>
          ))}
        </Rows>
      </Block>
      {past.length > 0 ? (
        <Block title="Já aconteceram">
          <Rows>
            {past.map((t) => (
              <Row key={t.trip_id} quiet href={page(t)} title={t.title} meta={join(tripDates(t), t.cities.join(", "))} />
            ))}
          </Rows>
        </Block>
      ) : null}
    </>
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
              <Fold label="Editar a viagem">
                <div className="flex flex-col gap-4">
                  <TripForm key={JSON.stringify([t.title, t.notes])} t={t} />
                  <DeleteForm action={deleteTrip} id={id} label="Excluir a viagem" confirmLabel="Toque de novo: apaga também as paradas, as reservas e o checklist" />
                </div>
              </Fold>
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
            <Block id="paradas" title="Paradas" opens={{ label: "Nova parada", form: <StopForm {...stopForm} /> }}>
              {stops.length === 0 ? <Empty>Nenhuma parada ainda. A primeira, em “Nova parada”, dá as datas da viagem.</Empty> : null}
              <Rows>
                {stops.map((s) => {
                  const city = cities.find((c) => c.id === s.city_id);
                  const country = countries.find((c) => c.code === city?.country_code);
                  return (
                    <Row
                      key={s.id}
                      id={`parada-${s.id}`}
                      lead={<DayMonth date={s.starts_on} />}
                      title={city?.name}
                      meta={join([country?.flag, country?.name].filter(Boolean).join(" "), rangeText(s.starts_on, s.ends_on))}
                      opens={{
                        look: "edit",
                        label: `Editar a parada: ${city?.name ?? ""}`,
                        form: (
                          <div className="flex flex-col gap-4">
                            <StopForm key={JSON.stringify(s)} {...stopForm} s={s} />
                            <DeleteForm action={deleteRow.bind(null, "trip_stops")} id={s.id} label="Excluir a parada" />
                            {city ? (
                              <Fold label="Editar a cidade">
                                <CityForm city={city} countries={countries} />
                              </Fold>
                            ) : null}
                          </div>
                        ),
                      }}
                    >
                      {s.notes ? <p className="pt-1 whitespace-pre-wrap">{s.notes}</p> : null}
                      {city?.notes ? <p className="pt-1 text-meta whitespace-pre-wrap text-muted">{city.notes}</p> : null}
                      <Link href={`/nos?ver=viagens&cidade=${s.city_id}&parada=${s.id}`} className={`self-start first-letter:uppercase ${button.text}`}>
                        {tipsLeft(figures.find((c) => c.city_id === s.city_id)?.tips_want ?? 0)}
                      </Link>
                    </Row>
                  );
                })}
              </Rows>
            </Block>

            <Block id="reservas" title="Reservas" opens={{ label: "Nova reserva", form: <BookingForm trip={id} /> }}>
              {bookings.length === 0 ? <Empty>Nenhuma reserva ainda. Guarde voos, hotéis e ingressos em “Nova reserva”.</Empty> : null}
              <Rows>
                {bookings.map((b) => {
                  const link = linkOf(b.link);
                  const day = b.starts_at ?? b.ends_at;
                  return (
                    <Row
                      key={b.id}
                      lead={day ? <DayMonth date={day.slice(0, 10)} /> : <Icon name={b.kind} size={24} />}
                      title={b.title}
                      meta={join(BOOKING_KINDS[b.kind], bookingTimes(b))}
                      opens={{
                        look: "edit",
                        label: `Editar a reserva: ${b.title}`,
                        form: (
                          <div className="flex flex-col gap-4">
                            <BookingForm key={JSON.stringify(b)} trip={id} b={b} />
                            <DeleteForm action={deleteRow.bind(null, "trip_bookings")} id={b.id} label="Excluir a reserva" />
                          </div>
                        ),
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

export function TripForm({ t }: { t?: Trip }) {
  return (
    <NoticeForm action={writeTrip} submit={<SubmitButton className="self-end">{t ? "Salvar" : "Criar"}</SubmitButton>}>
      <input type="hidden" name="id" value={t?.trip_id ?? ""} />
      <Field label="Título">
        <input data-focus={t ? undefined : ""} name="title" defaultValue={t?.title} required maxLength={120} className={inputClass} />
      </Field>
      <Notes value={t?.notes} />
    </NoticeForm>
  );
}

function StopForm({ trip, cities, countries, s }: { trip: string; cities: City[]; countries: Country[]; s?: Stop }) {
  const label = (c: City) => join(c.name, c.state_code && BRAZIL_STATES[c.state_code], countries.find((x) => x.code === c.country_code)?.name);
  return (
    <NoticeForm action={writeStop} submit={<SubmitButton className="self-end">{s ? "Salvar" : "Adicionar"}</SubmitButton>}>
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
    </NoticeForm>
  );
}

function BookingForm({ trip, b }: { trip: string; b?: Booking }) {
  const text = (name: "location" | "confirmation_code" | "link", label: string, maxLength: number) => (
    <Field label={label}>
      <input name={name} defaultValue={b?.[name] ?? ""} maxLength={maxLength} autoCapitalize={name === "location" ? undefined : "none"} className={inputClass} />
    </Field>
  );
  return (
    <NoticeForm action={writeBooking} submit={<SubmitButton className="self-end">{b ? "Salvar" : "Adicionar"}</SubmitButton>}>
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
    </NoticeForm>
  );
}
