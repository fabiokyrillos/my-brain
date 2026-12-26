import { useSyncExternalStore } from "react";
import { type Step, arrive, wayBack } from "@/lib/trail";

let trail: Step[] = [];
/** Where the browser's own "Voltar" led, until the page is there. */
let popped = "";
const listeners = new Set<() => void>();
const here = () => location.pathname + location.search;

/** Listens to "Voltar" while the app is there; after what lies over the page has had its say (`over.ts`). */
export function watchTrail() {
  const pop = () => {
    popped = here();
  };
  addEventListener("popstate", pop);
  return () => removeEventListener("popstate", pop);
}

/** The page has another address: told by the shell. */
export function trod() {
  const address = here();
  const next = address.startsWith("/login") ? [] : arrive(trail, address, popped === address);
  popped = "";
  if (next === trail) return;
  trail = next;
  for (const tell of listeners) tell();
}

const listen = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
const current = () => trail;
const NONE: Step[] = [];

/** Where the way back of this screen leads, once it is known. */
export const useWayBack = () => wayBack(useSyncExternalStore(listen, current, () => NONE));
