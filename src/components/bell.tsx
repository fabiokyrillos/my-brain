"use client";

import { IconButton } from "./icon-button";
import { useTalk } from "./shell";

/** How many things wait for a decision. Never a zero. */
export const Waiting = ({ n, className = "" }: { n: number; className?: string }) =>
  n > 0 ? (
    <span aria-hidden className={`grid h-5 min-w-5 place-items-center rounded-full bg-night px-1.5 text-nav font-bold text-on-night ${className}`}>
      {n > 9 ? "9+" : n}
    </span>
  ) : null;

export const pendingName = (n: number) => (n > 0 ? `Pendências, ${n}` : "Pendências");

/** The way to "Pendências", at the head of a root page on a phone. */
export function Bell() {
  const { pending } = useTalk();
  return (
    <IconButton look="raised" href="/pendencias" name={pendingName(pending)} icon="bell">
      <Waiting n={pending} className="absolute -top-1 -right-1 ring-2 ring-paper" />
    </IconButton>
  );
}
