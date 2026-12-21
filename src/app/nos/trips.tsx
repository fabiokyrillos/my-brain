import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rows } from "@/lib/house";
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
import { linkOf } from "@/lib/us";
import { BOOKING_KINDS } from "@/lib/vocab";
import { ConfirmButton } from "@/components/confirm-button";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { Checklist, CopyChecklist } from "./checklist";
import { card, save, summary, tab } from "./styles";
import { deleteRow, deleteTrip, writeBooking, writeCity, writeStop, writeTrip } from "./trip-actions";
import { CityChoice, CityFields } from "./trip-fields";
import { VisitedView } from "./visited";

const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");

export const TRIP_LISTS = ["viagens", "paises"] as const;
export type TripList = (typeof TRIP_LISTS)[number];
const LIST_LABELS: Record<TripList, string> = { viagens: "Viagens", paises: "Países e estados" };

export async function TripsView({ db, list }: { db: SupabaseClient; list: TripList }) {
  return (
    <>
      <div className="flex gap-4 text-sm">
        {TRIP_LISTS.map((l) => (
          <Link key={l} href={l === "viagens" ? "/nos?ver=viagens" : `/nos?ver=viagens&lista=${l}`} aria-current={l === list ? "page" : undefined} className={tab(l === list)}>
            {LIST_LABELS[l]}
          </Link>
        ))}
      </div>
      {list === "paises" ? <VisitedView db={db} /> : <TripList db={db} />}
    </>
  );
}

async function TripList({ db }: { db: SupabaseClient }) {
  const [trips, cities, countries, used] = await Promise.all([
    readTrips(db),
    readCities(db),
    readCountries(db),
    rows<{ city_id: string }>(db.from("trip_stops").select("city_id"), "cities in use"),
  ]);
  const past = trips.filter((t) => t.status === "past");
  const ahead = trips.filter((t) => t.status !== "past");
  const unused = cities.filter((c) => !used.some((u) => u.city_id === c.id));

  return (
    <>
      <details className={card}>
        <summary className={summary}>Nova viagem</summary>
        <div className="px-3 pb-3">
          <TripForm />
        </div>
      </details>
      {trips.length === 0 ? <p className="text-neutral-500">Nenhuma viagem ainda.</p> : null}
      <ul className="flex flex-col gap-2">
        {ahead.map((t) => (
          <li key={t.trip_id} className={card}>
            <Link href={`/nos?ver=viagens&viagem=${t.trip_id}`} className="flex flex-col gap-0.5 px-3 py-2">
              <strong className="font-medium wrap-anywhere">{t.title}</strong>
              <span className="text-sm">{tripDates(t)}</span>
              {t.status === "undated" ? null : <span className="text-sm font-medium">{tripState(t)}</span>}
              {t.cities.length > 0 ? <span className="text-sm text-neutral-600 wrap-anywhere">{t.cities.join(", ")}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
      {past.length > 0 ? (
        <section className="flex flex-col gap-2 text-neutral-500">
          <h2 className="font-medium">Já aconteceram</h2>
          <ul className="flex flex-col gap-2">
            {past.map((t) => (
              <li key={t.trip_id} className={card}>
                <Link href={`/nos?ver=viagens&viagem=${t.trip_id}`} className="flex flex-col px-3 py-2">
                  <span className="wrap-anywhere">{t.title}</span>
                  <span className="text-xs wrap-anywhere">{join(tripDates(t), t.cities.join(", "))}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {unused.length > 0 ? (
        <details className={card}>
          <summary className={summary}>Cidades sem viagem</summary>
          <ul className="flex flex-col gap-3 px-3 pb-3">
            {unused.map((c) => (
              <li key={c.id} className="flex flex-col gap-2">
                <span className="font-medium wrap-anywhere">{c.name}</span>
                <CityForm city={c} countries={countries} />
                <Remove table="cities" id={c.id} label="Excluir a cidade" />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}

/** One trip: its stops, its bookings and its checklist. */
export async function TripView({ db, id }: { db: SupabaseClient; id: string }) {
  const back = (
    <Link href="/nos?ver=viagens" className="self-start text-sm underline">
      ‹ Todas as viagens
    </Link>
  );
  const trips = await readTrips(db);
  const t = trips.find((x) => x.trip_id === id);
  if (!t) {
    return (
      <>
        {back}
        <p className="text-neutral-500">Essa viagem não existe mais.</p>
      </>
    );
  }
  const others = trips.filter((x) => x.trip_id !== id && x.checklist_total > 0);
  const [stops, bookings, items, cities, countries, ...lists] = await Promise.all([
    readStops(db, id),
    readBookings(db, id),
    readChecklist(db, id),
    readCities(db),
    readCountries(db),
    ...others.map((x) => readChecklist(db, x.trip_id)),
  ]);
  const sources = others.map((x, i) => ({ id: x.trip_id, label: tripLabel(x), groups: byGroup(lists[i]).map((g) => ({ name: g.name, count: g.items.length })) }));
  const stopForm = { trip: id, cities, countries };

  return (
    <>
      {back}
      <section className="flex flex-col gap-1">
        <h2 className="text-lg font-medium wrap-anywhere">{t.title}</h2>
        <p className="text-sm">{join(tripDates(t), tripLength(t))}</p>
        {t.status === "undated" ? null : <p className="text-sm font-medium">{tripState(t)}</p>}
        {t.countries.length > 0 ? <p className="text-sm text-neutral-600">{t.countries.join(", ")}</p> : null}
        {t.notes ? <p className="text-sm whitespace-pre-wrap wrap-anywhere">{t.notes}</p> : null}
      </section>

      <Part title="Paradas">
        {stops.map((s) => {
          const city = cities.find((c) => c.id === s.city_id);
          const country = countries.find((c) => c.code === city?.country_code);
          return (
            <li key={s.id} className={card}>
              <div className="flex flex-col px-3 py-2 text-sm">
                <span className="text-base wrap-anywhere">{city?.name}</span>
                <span className="text-neutral-600">{join([country?.flag, country?.name].filter(Boolean).join(" "), rangeText(s.starts_on, s.ends_on))}</span>
                {s.notes ? <p className="whitespace-pre-wrap wrap-anywhere">{s.notes}</p> : null}
                {city?.notes ? <p className="whitespace-pre-wrap wrap-anywhere text-neutral-600">{city.notes}</p> : null}
              </div>
              <Edit>
                <StopForm key={JSON.stringify(s)} {...stopForm} s={s} />
                <Remove table="trip_stops" id={s.id} label="Excluir a parada" />
                {city ? (
                  <details>
                    <summary className="cursor-pointer text-sm text-neutral-600">Editar a cidade</summary>
                    <div className="pt-2">
                      <CityForm city={city} countries={countries} />
                    </div>
                  </details>
                ) : null}
              </Edit>
            </li>
          );
        })}
        <New label="Nova parada">
          <StopForm {...stopForm} />
        </New>
      </Part>

      <Part title="Reservas">
        {bookings.map((b) => {
          const link = linkOf(b.link);
          return (
            <li key={b.id} className={card}>
              <div className="flex flex-col px-3 py-2 text-sm">
                <span className="text-xs text-neutral-500">{BOOKING_KINDS[b.kind]}</span>
                <span className="text-base wrap-anywhere">{b.title}</span>
                {bookingTimes(b) ? <span>{bookingTimes(b)}</span> : null}
                {b.location ? <span className="wrap-anywhere text-neutral-600">{b.location}</span> : null}
                {b.confirmation_code ? <span className="wrap-anywhere text-neutral-600">Código: {b.confirmation_code}</span> : null}
                {b.notes ? <p className="whitespace-pre-wrap wrap-anywhere">{b.notes}</p> : null}
                {link ? (
                  <a href={link} target="_blank" rel="noopener noreferrer" className="self-start text-blue-700 underline">
                    Abrir o link
                  </a>
                ) : null}
              </div>
              <Edit>
                <BookingForm key={JSON.stringify(b)} trip={id} b={b} />
                <Remove table="trip_bookings" id={b.id} label="Excluir a reserva" />
              </Edit>
            </li>
          );
        })}
        <New label="Nova reserva">
          <BookingForm trip={id} />
        </New>
      </Part>

      <section id="checklist" className="flex scroll-mt-28 flex-col gap-3">
        <h3 className="font-medium">Checklist</h3>
        <Checklist trip={id} groups={byGroup(items)} />
        {sources.length > 0 ? (
          <details>
            <summary className="cursor-pointer text-sm text-neutral-600">Copiar de outra viagem</summary>
            <CopyChecklist trip={id} sources={sources} />
          </details>
        ) : null}
      </section>

      <details className={card}>
        <summary className={summary}>Editar a viagem</summary>
        <div className="flex flex-col gap-3 px-3 pb-3">
          <TripForm key={JSON.stringify([t.title, t.notes])} t={t} />
          <form action={deleteTrip} className="self-start">
            <input type="hidden" name="id" value={id} />
            <ConfirmButton label="Excluir a viagem" confirmLabel="Toque de novo: apaga também as paradas, as reservas e o checklist" />
          </form>
        </div>
      </details>
    </>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-medium">{title}</h3>
      <ul className="flex flex-col gap-2">{children}</ul>
    </section>
  );
}

function Edit({ children }: { children: React.ReactNode }) {
  return (
    <details className="border-t border-neutral-200">
      <summary className={summary}>Editar</summary>
      <div className="flex flex-col gap-3 px-3 pb-3">{children}</div>
    </details>
  );
}

function New({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <li>
      <details className={card}>
        <summary className={summary}>{label}</summary>
        <div className="px-3 pb-3">{children}</div>
      </details>
    </li>
  );
}

function Remove({ table, id, label }: { table: string; id: string; label: string }) {
  return (
    <form action={deleteRow} className="self-start">
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="id" value={id} />
      <ConfirmButton label={label} />
    </form>
  );
}

function Notes({ value }: { value?: string | null }) {
  return (
    <Field label="Notas (opcional)">
      <textarea name="notes" defaultValue={value ?? ""} rows={2} maxLength={2000} className={inputClass} />
    </Field>
  );
}

const form = "flex flex-col gap-2";

function TripForm({ t }: { t?: Trip }) {
  return (
    <NoticeForm action={writeTrip} keep className={form}>
      <input type="hidden" name="id" value={t?.trip_id ?? ""} />
      <Field label="Título">
        <input name="title" defaultValue={t?.title} required maxLength={120} className={inputClass} />
      </Field>
      <Notes value={t?.notes} />
      <SubmitButton className={save}>{t ? "Salvar" : "Criar"}</SubmitButton>
    </NoticeForm>
  );
}

function StopForm({ trip, cities, countries, s }: { trip: string; cities: City[]; countries: Country[]; s?: Stop }) {
  const label = (c: City) => join(c.name, countries.find((x) => x.code === c.country_code)?.name);
  return (
    <NoticeForm action={writeStop} keep className={form}>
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
      <SubmitButton className={save}>{s ? "Salvar" : "Adicionar"}</SubmitButton>
    </NoticeForm>
  );
}

function CityForm({ city, countries }: { city: City; countries: Country[] }) {
  return (
    <NoticeForm key={JSON.stringify(city)} action={writeCity} keep className={form}>
      <input type="hidden" name="id" value={city.id} />
      <CityFields countries={countries} saved={city} />
      <Notes value={city.notes} />
      <SubmitButton className={save}>Salvar a cidade</SubmitButton>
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
    <NoticeForm action={writeBooking} keep className={form}>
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
      <SubmitButton className={save}>{b ? "Salvar" : "Adicionar"}</SubmitButton>
    </NoticeForm>
  );
}
