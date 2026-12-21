import { fold } from "./text.ts";
import { PLACE_KIND_KEYS, type PlaceKind, oneOf } from "./vocab.ts";

/**
 * The code of "Buscar dados" and of the pins that must not be wrong, apart from the network so that it is tested alone
 * (place-lookup.test.ts). What a search returns is text from the web: it fills fields and nothing else, so every value
 * is checked here and what fails is dropped. A pin never comes from the model: only from the geocoder, or from the
 * coordinates written in a Google Maps link that the person pasted.
 */

export type Pin = { latitude: number; longitude: number };

// Google Maps links.

const MAPS_HOSTS = ["google.com", "www.google.com", "maps.google.com", "google.com.br", "www.google.com.br", "maps.google.com.br", "goo.gl", "maps.app.goo.gl"];

function webAddress(value: unknown, max = 2000): URL | null {
  if (typeof value !== "string" || value.trim().length > max) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && url.hostname.includes(".") && !url.username && !url.port ? url : null;
  } catch {
    return null;
  }
}

function mapsAddress(value: unknown): URL | null {
  const url = webAddress(value);
  if (!url || !MAPS_HOSTS.includes(url.hostname)) return null;
  return url.hostname.startsWith("maps.") || /^\/maps(\/|$)/.test(url.pathname) ? url : null;
}

/** A pin from two numbers or numeric texts, when they are a place on Earth. */
function pinOf(latitude: unknown, longitude: unknown): Pin | null {
  const [lat, lng] = [latitude, longitude].map((v) => (v === "" || v === null || v === undefined ? NaN : Number(v)));
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0) ? { latitude: lat, longitude: lng } : null;
}

/** The coordinates a full Google Maps link carries: the place's (`!3d…!4d…`) before the map's centre (`@lat,lng`). */
export function pinOfMapsLink(link: string | null): Pin | null {
  const path = mapsAddress(link)?.pathname.replace(/%40/g, "@").replace(/%21/g, "!").replace(/%2C/gi, ",") ?? "";
  const m = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(path) ?? /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(path);
  return m && pinOf(m[1], m[2]);
}

// What the search returned.

export type Found = {
  address: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  kind: PlaceKind | null;
  cuisines: string[];
  instagram_url: string | null;
  maps_url: string | null;
  sources: string[];
};

/** One line of text of at most `max` characters; anything longer is dropped, not cut. */
function line(value: unknown, max: number) {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  return text && text.length <= max ? text : null;
}

/** A profile page on instagram.com, without what comes after its name. */
function instagramPage(value: unknown) {
  const url = webAddress(value);
  const name = url && /^(www\.)?instagram\.com$/.test(url.hostname) ? /^\/([\w.]{1,30})\/?$/.exec(url.pathname)?.[1] : null;
  return name && !/^(p|reel|reels|explore|accounts|stories)$/.test(name) ? `https://www.instagram.com/${name}/` : null;
}

/** A Google Maps link without coordinates: those would be the model's, and saving the link would make a pin of them. */
function mapsLink(value: unknown) {
  const url = mapsAddress(value);
  if (!url || !pinOfMapsLink(url.href)) return url?.href ?? null;
  url.pathname = url.pathname
    .split("/")
    .filter((part) => !/^(@|%40|data=)/.test(part))
    .join("/");
  return pinOfMapsLink(url.href) ? null : url.href;
}

/** Up to five web addresses, without repeats. */
export const sourceLinks = (list: unknown) =>
  [...new Set((Array.isArray(list) ? list : []).map((s) => webAddress(s)?.href).filter((s): s is string => Boolean(s)))].slice(0, 5);

/** The search's answer, checked. Null when it did not find the place, or when nothing that it says can be used. */
export function checkFound(answer: unknown, cuisinesInUse: string[]): Found | null {
  const a = (answer && typeof answer === "object" ? answer : {}) as Record<string, unknown>;
  if (a.found !== true) return null;
  const cuisines = (Array.isArray(a.cuisines) ? a.cuisines : [])
    .map((c) => line(c, 40))
    .filter((c): c is string => c !== null && !c.includes(","))
    .map((c) => cuisinesInUse.find((known) => fold(known) === fold(c)) ?? c);
  const found: Found = {
    address: line(a.address, 200),
    neighborhood: line(a.neighborhood, 80),
    city: line(a.city, 80),
    state: line(a.state, 80),
    country: line(a.country, 80),
    kind: oneOf(PLACE_KIND_KEYS, a.kind),
    cuisines: cuisines.filter((c, i) => cuisines.findIndex((x) => fold(x) === fold(c)) === i).slice(0, 3),
    instagram_url: instagramPage(a.instagram_url),
    maps_url: mapsLink(a.maps_url),
    sources: sourceLinks(a.sources),
  };
  return found.address || found.instagram_url || found.maps_url || found.cuisines.length > 0 ? found : null;
}

// The geocoder.

/** "Rua Um, 200 - Loja 3" → "200 Rua Um", the form Nominatim asks for in `street`. */
export function streetQuery(address: string) {
  const [street, ...rest] = address.split(/\s*,\s*|\s+[-–]\s+/);
  const number = rest.map((part) => /^(?:n[º°o]?\.?\s*)?(\d+\w?)\b/i.exec(part)?.[1]).find(Boolean);
  return number ? `${number} ${street}` : street;
}

/**
 * The pin among Nominatim's results: a street or something more precise, never a whole neighbourhood or city, and in the
 * neighbourhood given when one of them is. `exact` is false when only the street was found, or when it is not clear which.
 */
export function pinOfResults(results: unknown, neighborhood: string | null): { pin: Pin; exact: boolean } | null {
  const usable = (Array.isArray(results) ? (results as Record<string, unknown>[]) : [])
    .map((r) => ({ pin: pinOf(r?.lat, r?.lon), rank: Number(r?.place_rank), name: fold(String(r?.display_name ?? "")) }))
    .filter((r): r is { pin: Pin; rank: number; name: string } => r.pin !== null && r.rank >= 26);
  const near = neighborhood ? usable.filter((r) => r.name.includes(fold(neighborhood))) : usable;
  const best = near[0] ?? usable[0];
  return best ? { pin: best.pin, exact: best.rank >= 30 && (near.length > 0 || usable.length === 1) } : null;
}

/** Runs calls one after the other, each starting at least `gap` milliseconds after the one before it started. */
export function makeGate(gap: number, now = () => performance.now(), wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))) {
  let last = -Infinity;
  let queue: Promise<unknown> = Promise.resolve();
  return <T>(call: () => Promise<T>): Promise<T> => {
    const mine = queue.then(async () => {
      while (now() - last < gap) await wait(Math.ceil(gap - (now() - last)));
      last = now();
      return call();
    });
    queue = mine.catch(() => undefined);
    return mine;
  };
}
