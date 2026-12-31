"use client";

import { Tally } from "./badge";
import { IconButton } from "./icon-button";
import { useTalk } from "./shell";

export const pendingName = (n: number) => (n > 0 ? `Pendências, ${n}` : "Pendências");

/** The way to "Pendências", at the head of a root page on a phone; `bar`: in its top bar, with nothing over the edge; `night`: on the night of the head of Hoje. */
export function Bell({ bar = false, night = false, className = "" }: { bar?: boolean; night?: boolean; className?: string }) {
  const { pending } = useTalk();
  return (
    <IconButton look={bar ? "bare" : night ? "night" : "raised"} href="/pendencias" name={pendingName(pending)} icon="bell" className={className}>
      <Tally n={pending} sun={night} className={`absolute ring-2 ${night ? "ring-night" : "ring-paper"} ${bar ? "top-0.5 right-0.5 desk:-top-1 desk:-right-1" : "-top-1 -right-1"}`} />
    </IconButton>
  );
}
