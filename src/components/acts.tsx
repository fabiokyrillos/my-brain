"use client";

import { createContext, useContext, useLayoutEffect, useMemo, useState } from "react";
import type { IconName } from "./icons";

/**
 * What can be done on a page and has its place in the frame: `main`, the pill at the foot of a phone and the primary button
 * at the top of a computer; `more`, the "⋯" of the top, whose words a computer shows while they fit. `phone`: in that "⋯"
 * only on a phone, since on a computer it stands beside the thing that it is of. `bar`: in the top bar of a phone once the head
 * of the page has gone up, in the place of what is there until then. `desk`: the primary button of a computer only, since a
 * phone has it beside the thing that it is of.
 */
export type Dock = "main" | "more" | "phone" | "bar" | "desk";
/** A link, or what opens a sheet (`show`, told which control was pressed). `icon`: it may stand in the top bar of a phone by itself. `short`: what the pill shows of its name. `mark`: attributes of its own. `desk`: only a computer has it. `count`: over its icon. `goes`: it opens nothing, and takes the person to something of the page. `panel`: what a sheet of its name holds; in a "⋯" it is there at once. */
export type Act = { label: string; short?: string; icon?: IconName; id?: string; desk?: boolean; count?: number; goes?: boolean } & ({ href: string; scroll?: false; mark?: Record<`data-${string}`, string>; show?: undefined; panel?: undefined } | { show: (from: HTMLElement) => void; href?: undefined; panel?: undefined } | { panel: React.ReactNode; href?: undefined; show?: undefined });

type Kept = { dock: Dock; act: Act };
const Said = createContext<Kept[]>([]);
const Add = createContext<(one: Kept) => () => void>(() => () => {});

/** In the frame of a page: what its controls say of themselves, after the link that the page itself has as its `main`. */
export function ActsProvider({ main, children }: { main?: Act; children: React.ReactNode }) {
  const [said, setSaid] = useState<Kept[]>([]);
  const add = useMemo(
    () => (one: Kept) => {
      setSaid((all) => [...all, one]);
      return () => setSaid((all) => all.filter((x) => x !== one));
    },
    [],
  );
  const all = useMemo<Kept[]>(() => (main ? [{ dock: "main", act: main }, ...said] : said), [main, said]);
  return (
    <Add.Provider value={add}>
      <Said.Provider value={all}>{children}</Said.Provider>
    </Add.Provider>
  );
}

export const useActs = (...docks: Dock[]) => useContext(Said).filter((x) => docks.includes(x.dock)).map((x) => x.act);

/** A control that opens a sheet has its place in the frame, while it is on the page. */
export function useDocked(dock: Dock | undefined, { label, short, icon, count, goes, desk }: Pick<Act, "label" | "short" | "icon" | "count" | "goes" | "desk">, show: (from: HTMLElement) => void) {
  const add = useContext(Add);
  useLayoutEffect(() => (dock ? add({ dock, act: { label, short, icon, count, goes, desk, show } }) : undefined), [add, dock, label, short, icon, count, goes, desk, show]);
}

/** A link of the page that has its place in the frame. */
export function DockedLink({ label, href, id, scroll }: { label: string; href: string; id?: string; scroll?: false }) {
  const add = useContext(Add);
  useLayoutEffect(() => add({ dock: "more", act: { label, href, id, scroll } }), [add, label, href, id, scroll]);
  return null;
}
