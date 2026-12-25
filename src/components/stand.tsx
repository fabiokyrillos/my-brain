import type { Kind, PlaceKind } from "@/lib/vocab";
import { Icon, type IconName } from "./icons";

/** What stands where a picture would be: an icon, or the outline of a country or of a Brazilian state (`/formas`). */
export type StandIn = { icon: IconName } | { outline: string };

const PLACES: Record<PlaceKind, IconName> = { restaurant: "restaurant", cafe: "cafe", bar: "bar", outing: "outing", other: "pin" };
export const placeStand = (kind: PlaceKind): StandIn => ({ icon: PLACES[kind] });
export const cityStand = (c: { country_code: string; state_code: string | null }): StandIn => ({ outline: c.state_code ? `BR-${c.state_code}` : c.country_code });
/** What a record is, by its kind. */
export const KIND_ICONS: Record<Kind, IconName> = { note: "entries", decision: "decided", request: "flight", commitment: "flag", appointment: "calendar", event: "star", idea: "lamp", fact: "bookmark" };
/** A photo of a visit or of a tip that has no small copy, or whose file did not come. */
export const PHOTO_STAND: StandIn = { icon: "photo" };

/** Fills the box of its `Picture`. An outline that does not come leaves the plain tile. */
export function Stand({ of }: { of: StandIn }) {
  return (
    <span aria-hidden className="grid size-full place-items-center text-muted">
      {"icon" in of ? (
        <Icon name={of.icon} stroke={1.7} className="size-2/5 max-h-14 max-w-14 min-h-5 min-w-5" />
      ) : (
        <span className="absolute inset-[14%] bg-control mask-contain mask-center mask-no-repeat" style={{ maskImage: `url(/formas/${of.outline})` }} />
      )}
    </span>
  );
}
