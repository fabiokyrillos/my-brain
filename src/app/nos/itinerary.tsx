"use client";

import Link from "next/link";
import { useMemo } from "react";
import { counted } from "@/lib/text";
import { bookingWhen, codeInSight, nightsText, timeline } from "@/lib/trip-days";
import type { Country, Stop } from "@/lib/trips";
import { BOOKING_KINDS } from "@/lib/vocab";
import { Block, DayMonth, Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Icon } from "@/components/icons";
import { usePaneList } from "@/components/pane-list";
import { writeBooking, writeStop } from "./trip-actions";
import { type Booked, BookingFields, NewRow, type Offered, StopFields, bookingEdit, join, stopEdit } from "./trip-forms";

/** A stop, with what is known of its city: its name, its country, what is kept of it, how many tips are left to do, and the page of them. */
export type StopLine = Stop & { city: string; country: string | null; about: string | null; left: number; tips: string };

/** The height of its lines on a computer. */
const LOW = "desk:min-h-12 desk:py-1";
const WORDS = { previous: "Anterior do roteiro", next: "Próximo do roteiro", left: "Não está mais no roteiro." };

/** What a line says of a booking: the icon of its kind, and its word for who does not see it. */
export const KindIcon = ({ kind }: { kind: Booked["kind"] }) => (
  <>
    <Icon name={kind} size={22} />
    <span className="sr-only">{BOOKING_KINDS[kind]}</span>
  </>
);

/**
 * "Roteiro": a line of time, the stops in their order, each with its bookings under it, and in its place among them, by its
 * day, a booking that is in none. The line opens the editing, beside the list where there is room. `within`: it is a part
 * of "Resumo", where a phone has it short and only a computer has its two controls; null in its own tab. `first`: the
 * control of a new stop is the first of that page; `tips`: each stop leads to the tips of its city, as the page has them nowhere else.
 * `spent`: what each city cost, by its id, said under its first stop; `rest`: what is of none of them.
 */
export function Itinerary({ trip, stops, bookings, cities, countries, today, within = null, spent = {}, rest = null }: { trip: string; stops: StopLine[]; bookings: Booked[]; cities: Offered[]; countries: Country[]; today: string; within?: { first: boolean; tips: boolean } | null; spent?: Record<string, { amount: string; href: string }>; rest?: { words: string; href: string } | null }) {
  const { line, undated } = useMemo(() => timeline(stops, bookings), [stops, bookings]);
  const form = useMemo(() => ({ trip, cities, countries }), [trip, cities, countries]);
  const rows = useMemo(
    () => [
      ...line.flatMap((m) => [...(m.stop ? [{ id: m.stop.id, edit: stopEdit(form, m.stop) }] : []), ...m.bookings.map((b) => ({ id: b.id, edit: bookingEdit(trip, b) }))]),
      ...undated.map((b) => ({ id: b.id, edit: bookingEdit(trip, b) })),
    ],
    [line, undated, form, trip],
  );
  const { box, id, opens, walk, pane } = usePaneList({ rows, words: WORDS });
  const several = new Set(stops.map((s) => s.country)).size > 1;
  /** On a phone "Resumo" has only the lines. */
  const more = within ? "phone:hidden" : "";

  const booking = (b: Booked, from?: string) => (
    <Row
      key={b.id}
      row={b.id}
      open={b.id === id}
      className={LOW}
      alike="whole"
      lead={<KindIcon kind={b.kind} />}
      title={<span className="font-normal">{b.title}</span>}
      meta={join(bookingWhen(b, from), b.location, codeInSight(b, today) && b.confirmation_code && `código ${b.confirmation_code}`) || null}
      edit={{ ...bookingEdit(trip, b), look: "line", ...opens(b.id) }}
    />
  );
  const newStop = { label: "Nova parada", form: <NewRow action={writeStop} fields={<StopFields {...form} />} /> };
  const newBooking = { label: "Nova reserva", form: <NewRow action={writeBooking} fields={<BookingFields trip={trip} />} /> };

  return (
    <Block
      title={within ? "Roteiro" : "Paradas"}
      count={stops.length > 0 ? counted(stops.length, "parada", "paradas") : undefined}
      opens={[
        ...(stops.length > 0 ? [{ ...newStop, dock: within && !within.first ? ("more" as const) : ("main" as const), desk: Boolean(within) }] : []),
        { ...newBooking, dock: "more" as const, desk: Boolean(within) },
      ]}
    >
      {stops.length === 0 ? (
        <Empty title="Nenhuma parada ainda." opens={{ ...newStop, look: "main" }}>
          Uma parada é uma cidade com o dia de chegar e o de sair. A primeira dá as datas da viagem.
        </Empty>
      ) : null}
      <div ref={box} {...walk} className="flex flex-col gap-3">
        {line.length > 0 ? (
          <ol className="flex flex-col divide-y divide-line">
            {line.map(({ stop: s, bookings: own }) => (
              <li key={s ? s.id : own[0].id} className="min-w-0 py-1 first:pt-0">
                <ul aria-label={s ? s.city : "Fora das paradas"}>
                  {s ? (
                    <Row
                      id={`parada-${s.id}`}
                      row={s.id}
                      open={s.id === id}
                      className={LOW}
                      alike="whole"
                      lead={<DayMonth date={s.starts_on} />}
                      title={<span className="font-semibold">{s.city}</span>}
                      meta={several ? s.country : null}
                      trail={nightsText(s) ? <span className="text-meta text-muted">{nightsText(s)}</span> : null}
                      edit={{ ...stopEdit(form, s), look: "line", ...opens(s.id) }}
                    >
                      {s.notes ? <span className={`text-label whitespace-pre-wrap ${more}`}>{s.notes}</span> : null}
                      {s.about ? <span className={`text-meta whitespace-pre-wrap text-muted ${more}`}>{s.about}</span> : null}
                    </Row>
                  ) : null}
                  {own.map((b) => booking(b, s?.starts_on))}
                  {s && spent[s.city_id] && stops.find((x) => x.city_id === s.city_id)?.id === s.id ? (
                    <Row
                      className={LOW}
                      lead={<Icon name="money" size={22} />}
                      href={spent[s.city_id].href}
                      title={
                        <>
                          Gasto na cidade<span className="sr-only">: {s.city}</span>
                        </>
                      }
                      trail={<span className="font-semibold whitespace-nowrap">{spent[s.city_id].amount}</span>}
                    />
                  ) : null}
                  {s && (!within || within.tips) ? (
                    <li className={`flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 pl-9 desk:pl-7 ${more}`}>
                      <Link href={s.tips} className={button.tonal}>
                        Dicas da cidade<span className="sr-only">: {s.city}</span>
                      </Link>
                      {s.left > 0 ? <span className="text-meta text-muted">{s.left} a fazer</span> : null}
                    </li>
                  ) : null}
                </ul>
              </li>
            ))}
          </ol>
        ) : null}
        {undated.length > 0 ? (
          <div>
            <h3 className="text-label text-muted">Sem data</h3>
            <Rows label="Reservas sem data">{undated.map((b) => booking(b))}</Rows>
          </div>
        ) : null}
        {rest ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-label text-muted">{rest.words}</p>
            <Link href={rest.href} className={button.tonal}>
              Ver em Custos
            </Link>
          </div>
        ) : null}
      </div>
      {pane}
    </Block>
  );
}
