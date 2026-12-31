import Link from "next/link";
import { tripTile } from "@/lib/today";
import { tripPage } from "@/lib/trip-address";
import { shortRange } from "@/lib/trip-days";
import type { Trip } from "@/lib/trips";
import { LinkPending } from "@/components/link-pending";
import { Surface } from "@/components/surface";
import { tile } from "./tile";

/** The trip that is near, or under way: how far it is, its name and its dates. The one yellow tile of Hoje. */
export function TripCard({ trip, today }: { trip: Trip; today: string }) {
  const { figure, unit, said } = tripTile(trip, today);
  return (
    <Surface as="section" on="sun" pressable aria-label="Viagem" room={tile.room} className={tile.look}>
      <p className="leading-none">
        <span aria-hidden className={`font-display font-extrabold text-title-1 ${unit ? "desk:text-figure-l" : ""}`}>
          {figure}
        </span>
        {unit ? (
          <span aria-hidden className="ml-1 text-label font-semibold">
            {unit}
          </span>
        ) : null}
        <span className="sr-only">{said}</span>
      </p>
      <h2 className="mt-1 text-label font-bold">
        <Link href={tripPage(trip.trip_id)} className="stretch">
          <span className="line-clamp-2 wrap-anywhere">{trip.title}</span>
          <LinkPending />
        </Link>
      </h2>
      {trip.starts_on && trip.ends_on ? <p className="text-meta">{shortRange(trip.starts_on, trip.ends_on)}</p> : null}
    </Surface>
  );
}
