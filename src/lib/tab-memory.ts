import { type MoneyTab, TABS } from "./money-views.ts";

// How each tab of Finanças was left: what its address said, kept by the browser for this session and for nothing else. No
// secrets, and nothing of it is sent anywhere; tested in tab-memory.test.ts.

/** What each tab's address said, as it is written after the "?"; a tab that was not opened yet is not there. */
export type Left = Partial<Record<MoneyTab, string>>;

const KEY = "financas";
/** What is chosen, and the page of a list, are of that moment: coming back, the list is a list, from its top. */
const OF_THE_MOMENT = ["selecao", "ate", "pagina"];

/** The tab that a path is, if it is one. */
export const tabOf = (path: string) => (Object.keys(TABS) as MoneyTab[]).find((tab) => TABS[tab] === path) ?? null;

/** What was kept, whatever is written there now. */
export function readLeft(kept: string | null): Left {
  try {
    const all: unknown = JSON.parse(kept ?? "{}");
    return Object.fromEntries(Object.entries(all ?? {}).filter(([tab, query]) => Object.hasOwn(TABS, tab) && typeof query === "string"));
  } catch {
    return {};
  }
}

/** The same, once a tab was seen with this in its address: the last way in is the one that is remembered. */
export function seenAt(left: Left, tab: MoneyTab, query: string): Left {
  const params = new URLSearchParams(query);
  for (const name of OF_THE_MOMENT) params.delete(name);
  return { ...left, [tab]: params.toString() };
}

// The browser may refuse to keep it (private windows): then it is only until the page is loaded again.
let held: string | null = null;
const waiting = new Set<() => void>();
export const kept = () => {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return held;
  }
};
function keep(next: string | null) {
  held = next;
  try {
    if (next === null) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, next);
  } catch {}
  for (const tell of waiting) tell();
}
export const watch = (changed: () => void) => {
  waiting.add(changed);
  return () => {
    waiting.delete(changed);
  };
};
export const remember = (tab: MoneyTab, query: string) => keep(JSON.stringify(seenAt(readLeft(kept()), tab, query)));
/** Another person may sign in here next. */
export const forget = () => keep(null);
