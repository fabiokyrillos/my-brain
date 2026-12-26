"use client";

import { createContext, useContext, useLayoutEffect, useMemo, useState } from "react";
import type { IconName } from "./icons";

/**
 * What can be done on a page and has its place in the frame of a phone: `main`, the pill at the foot; `more`, the "⋯" of
 * the top. On a computer the control stays where the page has it, and it is the one that opens the form in both.
 */
export type Dock = "main" | "more";
/** A link, or what opens a sheet (`show`, told which control was pressed). `icon`: it may stand in the top bar by itself. `short`: what the pill shows of its name. `mark`: attributes of its own. */
export type Act = { label: string; short?: string; icon?: IconName; id?: string } & ({ href: string; scroll?: false; mark?: Record<`data-${string}`, string>; show?: undefined } | { show: (from: HTMLElement) => void; href?: undefined });

type Kept = { dock: Dock; act: Act };
const Said = createContext<Kept[]>([]);
const Add = createContext<(one: Kept) => () => void>(() => () => {});

/** In the frame of a page: what its controls say of themselves. */
export function ActsProvider({ children }: { children: React.ReactNode }) {
  const [said, setSaid] = useState<Kept[]>([]);
  const add = useMemo(
    () => (one: Kept) => {
      setSaid((all) => [...all, one]);
      return () => setSaid((all) => all.filter((x) => x !== one));
    },
    [],
  );
  return (
    <Add.Provider value={add}>
      <Said.Provider value={said}>{children}</Said.Provider>
    </Add.Provider>
  );
}

export const useActs = (dock: Dock) => useContext(Said).filter((x) => x.dock === dock).map((x) => x.act);

/** A control that opens a sheet has its place in the frame too, while it is on the page. */
export function useDocked(dock: Dock | undefined, { label, short, icon }: Pick<Act, "label" | "short" | "icon">, show: (from: HTMLElement) => void) {
  const add = useContext(Add);
  useLayoutEffect(() => (dock ? add({ dock, act: { label, short, icon, show } }) : undefined), [add, dock, label, short, icon, show]);
}

/** A link of the page that a phone has in the "⋯" of its top. */
export function DockedLink({ label, href, scroll }: { label: string; href: string; scroll?: false }) {
  const add = useContext(Add);
  useLayoutEffect(() => add({ dock: "more", act: { label, href, scroll } }), [add, label, href, scroll]);
  return null;
}
