import { inCosts } from "./areas.ts";

/**
 * The screens that the person came through, for the way back of a phone: a deeper screen goes back to the one it was
 * opened from, as it was left, and not always to the same place. Kept in the memory of the page only; with nothing kept
 * (the app was just opened there) a screen goes back to the one above it. Tested in trail.test.ts.
 */

/** `screen`: what is the same screen whatever is chosen in it; `address`: as it was last seen; `direct`: the entry of the browser's history right before its own is the screen before it. */
export type Step = { screen: string; address: string; direct: boolean };

/** What in an address says which screen it is; anything else is a tab of it, a filter or a page of a list. */
const SAYS = ["ver", "lista", "viagem", "cidade", "dica", "lugar", "id", "novo", "fotos"];
const MANY = 30;

/** "/nos?viagem=1&aba=custos" is the screen "/nos?viagem=1". The view that a page opens on is the page. */
export function screenOf(address: string): string {
  const { pathname, searchParams } = new URL(address, "http://app");
  const says = SAYS.flatMap((name) => {
    const value = searchParams.get(name)?.trim();
    // Inside a trip, a city is a filter of its costs.
    if (name === "cidade" && searchParams.get("viagem")?.trim()) return [];
    return value && !(name === "ver" && (value === "viagens" || value === "tarefas")) ? [`${name}=${value}`] : [];
  });
  // All the photos of a trip are a page of their own, and no tab of it.
  if (searchParams.get("aba")?.trim() === "fotos" && says.some((name) => name.startsWith("viagem="))) says.push("aba=fotos");
  // What every trip cost is a page of its own; the other parts that `visao` names are places in "Viagens".
  if (pathname === "/nos" && inCosts((name) => searchParams.get(name)?.trim() ?? "")) says.push("visao=custos");
  return says.length > 0 ? `${pathname}?${says.join("&")}` : pathname;
}

/** A task that ends: once it is left, nothing goes back to it. */
const isTask = (screen: string) => /^\/financas\/(novo|importar)$|[?&](novo|fotos)=/.test(screen);

/** What the trail is once `address` is on the screen; `back`: it was reached through the history of the browser. */
export function arrive(trail: Step[], address: string, back: boolean): Step[] {
  const screen = screenOf(address);
  const last = trail.at(-1);
  if (last?.screen === screen) return last.address === address ? trail : [...trail.slice(0, -1), { screen, address, direct: false }];
  const rest = last && isTask(last.screen) ? trail.slice(0, -1) : trail;
  const before = rest.findLastIndex((s) => s.screen === screen);
  if (before >= 0) {
    const was = rest[before];
    return [...rest.slice(0, before), { screen, address, direct: back && was.direct && was.address === address }];
  }
  return [...rest.slice(1 - MANY), { screen, address, direct: !back && last !== undefined && rest === trail }];
}

/** Where the way back of the screen in sight leads: null when nothing is kept. `direct`: one step back in the browser does it, and finds the page as far down as it was. */
export function wayBack(trail: Step[]): { address: string; direct: boolean } | null {
  const from = trail.at(-2);
  return from ? { address: from.address, direct: trail.at(-1)!.direct } : null;
}
