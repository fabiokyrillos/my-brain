import "server-only";
import { fold } from "@/lib/text";
import { type Pin, makeGate, pinOfMapsLink, pinOfResults, streetQuery } from "@/lib/place-lookup";

/**
 * The pin of a place, from OpenStreetMap's Nominatim. Its usage policy
 * (https://operations.osmfoundation.org/policies/nominatim/) is why this file looks as it does: every call goes through
 * one gate, at most one a second; a call happens only when a person saves a place, never in a loop or while typing; the
 * User-Agent names this application; the answer is kept on the place and an address that did not change is not asked
 * again; and the service can be switched without a code change (GEOCODER_URL).
 */

const inTurn = makeGate(1100);
const ADDRESS = "https://nominatim.openstreetmap.org/search";

type Address = { address: string | null; neighborhood: string | null; city: string | null };
type Kept = Address & { maps_url: string | null; latitude: number | null; longitude: number | null };
/** Where the search said the city is, which the table does not keep; it only narrows this one lookup. */
export type Hints = { state: string | null; country: string | null };

async function lookUp(a: Address, hints: Hints): Promise<ReturnType<typeof pinOfResults> | "failed"> {
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const query = new URLSearchParams({ street: streetQuery(a.address ?? ""), city: a.city ?? "", format: "jsonv2", limit: "5" });
  if (hints.state) query.set("state", hints.state);
  if (hints.country) query.set("country", hints.country);
  try {
    const response = await inTurn(() =>
      fetch(`${process.env.GEOCODER_URL || ADDRESS}?${query}`, {
        headers: { "User-Agent": `MyBrain/2.0${site ? ` (+https://${site})` : ""}`, "Accept-Language": "pt-BR" },
        signal: AbortSignal.timeout(10_000),
      }),
    );
    if (!response.ok) throw new Error(`status ${response.status}`);
    return pinOfResults(await response.json(), a.neighborhood);
  } catch (error) {
    // Never the address: only what went wrong.
    console.error("geocoder failed", error instanceof Error ? (error.name === "Error" ? error.message : error.name) : "");
    return "failed";
  }
}

/** What to tell the person about the pin: found, found on the street only, not found, no answer. */
export type PinNote = "ok" | "rua" | "nada" | "falhou";

const sameAddress = (a: Address, b: Address) =>
  ([a.address, a.neighborhood, a.city].map((v) => fold(v ?? "")).join("|") === [b.address, b.neighborhood, b.city].map((v) => fold(v ?? "")).join("|"));

/**
 * The pin of a place that was just saved: from the coordinates in its Google Maps link, or else from its address.
 * `before` is the place as it was, null for a new one; `asked`: the person used "Buscar dados", so an address without a
 * pin is looked up even if it is the same. `pin` is undefined when what is stored stays.
 */
export async function locate(before: Kept | null, now: Address & { maps_url: string | null }, asked: boolean, hints: Hints): Promise<{ pin?: Pin | null; note?: PinNote }> {
  const pinned = before !== null && before.latitude !== null && before.longitude !== null;
  const moved = !before || !sameAddress(before, now);
  const inLink = pinOfMapsLink(now.maps_url);
  if (inLink && (!pinned || moved || now.maps_url !== before.maps_url)) return { pin: inLink, note: "ok" };
  if (!moved && (pinned || !asked)) return {};
  const none = pinned ? { pin: null } : {}; // the old pin was the old address's
  if (!now.address || !now.city) return none;
  const found = await lookUp(now, hints);
  if (found === "failed") return { ...none, note: "falhou" };
  return found ? { pin: found.pin, note: found.exact ? "ok" : "rua" } : { ...none, note: "nada" };
}
