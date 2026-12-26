"use client";

import { IconButton } from "./icon-button";
import { useTalk } from "./shell";

/** How many things wait for a decision. Never a zero. */
export const Waiting = ({ n, className = "" }: { n: number; className?: string }) =>
  n > 0 ? (
    <span aria-hidden className={`grid tally place-items-center rounded-full bg-night font-bold text-on-night ${className}`}>
      {n > 9 ? "9+" : n}
    </span>
  ) : null;

export const pendingName = (n: number) => (n > 0 ? `Pendências, ${n}` : "Pendências");

/** The way to "Pendências", at the head of a root page on a phone; `bar`: in its top bar, with nothing over the edge. */
export function Bell({ bar = false }: { bar?: boolean }) {
  const { pending } = useTalk();
  return (
    <IconButton look={bar ? "bare" : "raised"} href="/pendencias" name={pendingName(pending)} icon="bell">
      <Waiting n={pending} className={`absolute ring-2 ring-paper ${bar ? "top-0.5 right-0.5" : "-top-1 -right-1"}`} />
    </IconButton>
  );
}
