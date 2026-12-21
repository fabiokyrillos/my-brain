import "server-only";
import { fold } from "@/lib/text";
import { type FromLink, type Pin, addressOfReverse, makeGate, nameInLabel, pinOfResults, readMapsLink, streetQuery, whyFailed } from "@/lib/place-lookup";

/**
 * The pin of a place, and the address of a pin, from OpenStreetMap's Nominatim. Its usage policy
 * (https://operations.osmfoundation.org/policies/nominatim/) is why this file looks as it does: every call goes through
 * one gate, at most one a second; a call happens only when a person saves a place or presses "Buscar dados", never in a
 * loop or while typing; the User-Agent names this application; the answer is kept on the place and an address that did not change is not asked
 * again; and the service can be switched without a code change (GEOCODER_URL).
 */

const inTurn = makeGate(1100);
const ADDRESS = "https://nominatim.openstreetmap.org/search";

type Address = { address: string | null; neighborhood: string | null; city: string | null };
type Kept = Address & { maps_url: string | null; latitude: number | null; longitude: number | null };
/** Where the search said the city is, which the table does not keep; it only narrows this one lookup. */
export type Hints = { state: string | null; country: string | null };

/** One request to the geocoder, in its turn. The reverse lookup is the search's neighbour: `…/search`, `…/reverse`. */
async function ask(what: "search" | "reverse", query: Record<string, string>, ms: number): Promise<{ answer: unknown } | "failed"> {
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const search = process.env.GEOCODER_URL || ADDRESS;
  try {
    const url = `${what === "search" ? search : new URL("reverse", search)}?${new URLSearchParams({ ...query, format: "jsonv2" })}`;
    const response = await inTurn(() =>
      fetch(url, {
        headers: { "User-Agent": `MyBrain/2.0${site ? ` (+https://${site})` : ""}`, "Accept-Language": "pt-BR" },
        signal: AbortSignal.timeout(ms),
      }),
    );
    if (!response.ok) throw Object.assign(new Error(), { status: response.status });
    return { answer: await response.json() };
  } catch (error) {
    // Never the address or the coordinates: only what went wrong.
    console.error(`geocoder ${what} failed`, whyFailed(error));
    return "failed";
  }
}

async function lookUp(a: Address, { state, country }: Hints): Promise<ReturnType<typeof pinOfResults> | "failed"> {
  const query = { street: streetQuery(a.address ?? ""), city: a.city ?? "", limit: "5", ...(state && { state }), ...(country && { country }) };
  const found = await ask("search", query, 10_000);
  return found === "failed" ? found : pinOfResults(found.answer, a.neighborhood);
}

/** Reads a Google Maps link, opening it when it is a short one. */
async function openLink(link: string) {
  const read = await readMapsLink(link, fetch);
  if (read.why) console.error("map link not read", read.why);
  return read;
}

/** For "Buscar dados": the label of a Google Maps link, and the address of its point. At most 4 s, and 6 s in the geocoder. */
export async function readPlaceLink(link: string): Promise<FromLink> {
  const { pin, label, failed } = await openLink(link);
  const reverse = pin ? await ask("reverse", { lat: String(pin.latitude), lon: String(pin.longitude) }, 6_000) : "failed";
  const at = reverse === "failed" ? null : addressOfReverse(reverse.answer);
  return { address: null, neighborhood: null, city: null, state: null, country: null, ...at, name: nameInLabel(label, at), outcome: failed ? "failed" : pin || label ? "read" : "empty" };
}

/**
 * What to tell the person about the pin: found, found on the street only, not found, no answer; and, of a link that gave
 * none: it does not carry the position, it could not be opened, it could not be opened and the earlier pin stays.
 */
export type PinNote = "ok" | "rua" | "nada" | "falhou" | "semposicao" | "fechado" | "mantido";

const sameAddress = (a: Address, b: Address) =>
  ([a.address, a.neighborhood, a.city].map((v) => fold(v ?? "")).join("|") === [b.address, b.neighborhood, b.city].map((v) => fold(v ?? "")).join("|"));

/**
 * The pin of a place that was just saved: from the coordinates in its Google Maps link, or else from its address.
 * `before` is the place as it was, null for a new one; `asked`: the person used "Buscar dados", so the link is read again,
 * and an address without a pin looked up, even if they are the same. `pin` is undefined when what is stored stays.
 */
export async function locate(before: Kept | null, now: Address & { maps_url: string | null }, asked: boolean, hints: Hints): Promise<{ pin?: Pin | null; note?: PinNote }> {
  const pinned = before !== null && before.latitude !== null && before.longitude !== null;
  const moved = !before || !sameAddress(before, now);
  const link = now.maps_url && (!pinned || moved || asked || now.maps_url !== before.maps_url) ? await openLink(now.maps_url) : null;
  if (link?.pin) return { pin: link.pin, note: "ok" };
  if (!moved && pinned) return link?.failed ? { note: "mantido" } : {};
  const ofLink: PinNote | undefined = link ? (link.failed ? "fechado" : "semposicao") : undefined;
  if (!moved && !asked) return { note: ofLink };
  const none = { ...(pinned && { pin: null }), note: ofLink }; // the old pin was the old address's
  if (!now.address || !now.city) return none;
  const found = await lookUp(now, hints);
  if (found === "failed") return { ...none, note: ofLink ?? "falhou" };
  return found ? { pin: found.pin, note: found.exact ? "ok" : "rua" } : { ...none, note: ofLink ?? "nada" };
}
