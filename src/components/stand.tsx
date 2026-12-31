import type { Kind, PlaceKind } from "@/lib/vocab";
import { Icon, type IconName } from "./icons";

/** What stands where a picture would be: an icon, or the outline of a country or of a Brazilian state (`/formas`). `ground`: one of the six colours of a place (`groundOf`), in the place of the plain tile. */
export type StandIn = ({ icon: IconName } | { outline: string }) & { ground?: number };

const PLACES: Record<PlaceKind, IconName> = { restaurant: "restaurant", cafe: "cafe", bar: "bar", outing: "outing", other: "pin" };
export const placeStand = (kind: PlaceKind): StandIn => ({ icon: PLACES[kind] });
export const cityStand = (c: { country_code: string; state_code: string | null }): StandIn => ({ outline: c.state_code ? `BR-${c.state_code}` : c.country_code });
/** What a record is, by its kind. */
export const KIND_ICONS: Record<Kind, IconName> = { note: "entries", decision: "decided", request: "flight", commitment: "flag", appointment: "calendar", event: "star", idea: "lamp", fact: "bookmark", meeting: "pair" };
/** A photo of a visit or of a tip that has no small copy, or whose file did not come. */
export const PHOTO_STAND: StandIn = { icon: "photo" };

const GROUNDS = ["", "bg-place-1", "bg-place-2", "bg-place-3", "bg-place-4", "bg-place-5", "bg-place-6"];

/** Fills the box of its `Picture`. An outline that does not come leaves the plain tile. */
export function Stand({ of }: { of: StandIn }) {
  return (
    <span aria-hidden className={`grid size-full place-items-center text-muted ${GROUNDS[of.ground ?? 0]}`}>
      {"icon" in of ? (
        <Icon name={of.icon} stroke={1.7} className="size-2/5 max-h-14 max-w-14 min-h-5 min-w-5" />
      ) : (
        <span className={`absolute inset-[14%] ${of.ground ? "bg-night/30" : "bg-control"} mask-contain mask-center mask-no-repeat`} style={{ maskImage: `url(/formas/${of.outline})` }} />
      )}
    </span>
  );
}
