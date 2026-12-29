import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { photoLinks } from "@/lib/photos";
import { tripWords } from "@/lib/today";
import { tripPage } from "@/lib/trip-address";
import { type Trip, readTripPhotos, tripDates } from "@/lib/trips";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Picture } from "@/components/picture";
import { Surface } from "@/components/surface";
import { tripStand } from "./nos/cover";

/** The trip that is near, or under way: how far it is, its name, its dates, what is left of its list and its photo, small. The one large yellow of Hoje. */
export async function TripCard({ db, trip, today }: { db: SupabaseClient; trip: Trip; today: string }) {
  // Without its photo the trip is told all the same.
  const { cover, city } = await readTripPhotos(db).then((of) => of(trip.trip_id), () => ({ cover: null, city: null }));
  const link = cover ? await photoLinks(db, [cover.thumb]).catch(() => null) : null;
  const { days, when, left } = tripWords(trip, today);
  return (
    <Surface as="section" on="sun" pressable aria-label="Viagem" room="py-3 px-4 desk:py-2" className="flex items-center gap-4 desk:min-h-21">
      {days === undefined ? null : (
        <p className="flex shrink-0 flex-col items-center leading-none">
          <span className="sr-only">Faltam </span>
          <span className="font-display text-figure-l leading-none">{days}</span>
          <span className="text-label font-semibold">dias</span>
        </p>
      )}
      <div className="min-w-0 flex-1 wrap-anywhere">
        <h2 className="text-title-2">
          <Link href={tripPage(trip.trip_id)} className="stretch">
            {trip.title}
            <LinkPending />
          </Link>
        </h2>
        <p className="text-label font-normal">
          {when ? <span className="block font-semibold first-letter:uppercase">{when}</span> : null}
          {[tripDates(trip), left].filter(Boolean).join(" · ")}
        </p>
      </div>
      <Picture src={(cover && link?.(cover.thumb)) || null} stand={tripStand(trip.trip_id, city ?? undefined)} className="size-14 shrink-0 rounded-field" />
      <Icon name="right" size={18} />
    </Surface>
  );
}
