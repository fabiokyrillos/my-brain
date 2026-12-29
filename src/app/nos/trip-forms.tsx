import type { Booking, City, Country, Stop, Trip } from "@/lib/trips";
import { BOOKING_KINDS, BRAZIL_STATES } from "@/lib/vocab";
import { button } from "@/components/button";
import type { Edit } from "@/components/edit-dialog";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { NoticeForm, type NoticeAction } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { deleteRow, writeBooking, writeStop } from "./trip-actions";
import { CityChoice } from "./trip-fields";

/** The forms of a trip, of its stops and of its bookings, and what the pages of Nós share with them. The browser has them too: the lines of "Roteiro" open beside it. */

export const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");

export function Notes({ value }: { value?: string | null }) {
  return (
    <Field label="Notas (opcional)">
      <textarea name="notes" defaultValue={value ?? ""} rows={2} maxLength={2000} className={inputClass} />
    </Field>
  );
}

export function NewRow({ action, label = "Adicionar", fields }: { action: NoticeAction; label?: string; fields: React.ReactNode }) {
  return (
    <NoticeForm action={action} submit={<SubmitButton className="self-end">{label}</SubmitButton>}>
      {fields}
    </NoticeForm>
  );
}

export function TripFields({ t }: { t?: Trip }) {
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

/** A city, as the form of a stop offers it. */
export type Offered = Pick<City, "id" | "name" | "country_code" | "state_code">;

export function StopFields({ trip, cities, countries, s }: { trip: string; cities: Offered[]; countries: Country[]; s?: Stop }) {
  const label = (c: Offered) => join(c.name, c.state_code && BRAZIL_STATES[c.state_code], countries.find((x) => x.code === c.country_code)?.name);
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

export function BookingFields({ trip, b }: { trip: string; b?: Booking }) {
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

/** A booking, with its link when that is one that may be opened (`linkOf`). */
export type Booked = Booking & { href: string | null };

/** What the line of a stop opens, and that of a booking, wherever they are shown. */
export const stopEdit = (form: { trip: string; cities: Offered[]; countries: Country[] }, s: Stop): Edit => ({
  title: "Editar parada",
  action: writeStop,
  fields: <StopFields {...form} s={s} />,
  remove: { action: deleteRow.bind(null, "trip_stops"), id: s.id },
});
export const bookingEdit = (trip: string, b: Booked): Edit => ({
  title: "Editar reserva",
  action: writeBooking,
  fields: <BookingFields trip={trip} b={b} />,
  links: b.href ? (
    <a href={b.href} target="_blank" rel="noopener noreferrer" className={`self-start ${button.tonal}`}>
      Abrir o link
    </a>
  ) : undefined,
  remove: { action: deleteRow.bind(null, "trip_bookings"), id: b.id },
});
