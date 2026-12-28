import { createContext, useSyncExternalStore } from "react";

/**
 * The one place at the right of a wide computer, for what is opened beside a list (`EditPane`). The conversation has the
 * same place, one at a time: while something is here, it waits underneath.
 */
type Held = {
  /** Does `then`, after the question when something in it was changed and not saved; `kept`, when the person stays. */
  ask: (then: () => void, kept?: () => void) => void;
  close: () => void;
};

/** Where there is room for it, for the code that runs in the browser: from the same width on, the conversation takes its room from the page. */
const ROOMY = "(width >= 80rem) and (pointer: fine)";
export const isRoomy = () => matchMedia(ROOMY).matches;

/** Whether a field is there, where it stands with others in two columns. */
export const InPane = createContext(false);

let held: Held | null = null;
const heard = new Set<() => void>();
const listen = (changed: () => void) => {
  heard.add(changed);
  return () => void heard.delete(changed);
};
const put = (next: Held | null) => {
  held = next;
  for (const tell of heard) tell();
};

/** Puts something there, until what this answers is called. */
export function holdPane(pane: Held) {
  put(pane);
  return () => {
    if (held === pane) put(null);
  };
}

/** Whether something is there. */
export const usePane = () => useSyncExternalStore(listen, () => held !== null, () => false);

/** Whether this window has room for it. */
export const useRoomy = () =>
  useSyncExternalStore(
    (changed) => {
      const query = matchMedia(ROOMY);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    isRoomy,
    () => false,
  );

/** Does `then` in what is there, once nothing in it would be lost. */
export const askPane = (then: () => void) => (held ? held.ask(then) : then());

/** Does `then` once nothing is there: what is, is closed first, and asks when something in it would be lost. */
export function leavePane(then: () => void, kept?: () => void) {
  const pane = held;
  if (!pane) return then();
  pane.ask(() => {
    pane.close();
    then();
  }, kept);
}
