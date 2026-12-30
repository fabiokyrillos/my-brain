import { isInside } from "./areas.ts";
import { TABS } from "./money-views.ts";
import { screenOf } from "./trail.ts";

// How one page becomes another: what kind of move it is from one address to the next. No secrets; tested in moves.test.ts.

/** `up`: into a thing, whose page comes up; `fade`: another area or tab, or the way back by a link; null: nothing moves. */
export type Move = "up" | "fade" | null;

const parsed = (address: string) => new URL(address, "http://app");
const saysOf = (params: Pick<URLSearchParams, "get">) => (name: string) => params.get(name)?.trim() ?? "";

/** The same address, however it is written. */
export function sameAddress(a: string, b: string) {
  const [x, y] = [parsed(a), parsed(b)];
  return x.pathname === y.pathname && x.searchParams.toString() === y.searchParams.toString();
}

/** The things of Nós whose page opens with their photo, the outer ones first. */
const THINGS = ["lugar", "viagem", "cidade", "dica"];
/** A city inside a trip is only what filters its costs. */
const isCity = (says: (name: string) => string) => Boolean(says("cidade") && !says("viagem"));
/** How far inside its area an address is. */
function depthOf({ pathname, searchParams }: URL) {
  const says = saysOf(searchParams);
  if (!isInside(pathname, says) || Object.values(TABS).some((tab) => tab === pathname)) return 0;
  if (pathname !== "/nos") return 1;
  return says("dica") ? 3 : isCity(says) || says("aba") === "fotos" ? 2 : 1;
}

/** The screen and the tab in it; anything else that an address says is a filter, a month or a page of a list. */
const placeOf = (url: URL) => `${screenOf(url.href)} ${saysOf(url.searchParams)("aba")} ${url.pathname === "/nos" ? saysOf(url.searchParams)("visao") : ""}`;

/** `beside`: a computer, where a record opens at the side of its list, which stays. */
export function moveOf(from: string, to: string, beside = false): Move {
  const [a, b] = [parsed(from), parsed(to)];
  if (placeOf(a) === placeOf(b) || a.pathname === "/login" || b.pathname === "/login") return null;
  if (beside && a.pathname === "/registros" && b.pathname === "/registros") return null;
  // A step of the round of the photos, which is one task.
  if (saysOf(a.searchParams)("fotos") && saysOf(b.searchParams)("fotos")) return null;
  return depthOf(b) > depthOf(a) ? "up" : "fade";
}

/** Which thing of Nós an address opens; "" for the lists, and for the round of the photos, which is one task. */
export function thingOf(params: Pick<URLSearchParams, "get">) {
  const says = saysOf(params);
  return says("fotos") ? "" : THINGS.map((name) => (name === "cidade" && !isCity(says) ? "" : says(name))).join(" ").trim();
}

/** Whether the page of an address opens with the photo of what it is of. */
export function hasPhotoHead(address: string) {
  const { pathname, searchParams } = parsed(address);
  const says = saysOf(searchParams);
  return pathname === "/nos" && !says("aba") && !says("fotos") && THINGS.some((name) => says(name));
}
