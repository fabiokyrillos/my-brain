"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { ViewTransition, useEffect, useLayoutEffect, useState } from "react";
import { MOVES, arrived, begin, grown, moving, placed, smallOf, watchMoves } from "./moves";
import { Picture } from "./picture";
import type { StandIn } from "./stand";

const useAddress = () => {
  const [path, query] = [usePathname(), useSearchParams().toString()];
  return query ? `${path}?${query}` : path;
};

/** Where the pages stand: when one takes the place of another it moves as `moves.ts` says, and at no other moment. */
export function Moves({ children }: { children: React.ReactNode }) {
  const address = useAddress();
  const [at, setAt] = useState(address);
  if (at !== address) {
    begin(at, address);
    setAt(address);
  }
  useEffect(watchMoves, []);
  useLayoutEffect(placed, [address]);
  useEffect(arrived, [address]);
  // A page is laid out by the room it has, which the panel of the conversation takes from it: `wide:`, `narrow:`.
  const page = <div className="@container/page">{children}</div>;
  return MOVES ? (
    <ViewTransition default="none" update={moving}>
      {page}
    </ViewTransition>
  ) : (
    page
  );
}

const place = "absolute inset-0 -z-1";
/** The photo of a head: the one that was pressed to come here stands under it, stretched, until it is there. `stand`: null while the page is on its way. */
export function HeadPicture({ src, stand }: { src: string | null; stand: StandIn | null }) {
  const small = smallOf(useAddress());
  const large = stand && (src || !small);
  if (!small || (stand && !src)) return large ? <Picture src={src} stand={stand} eager className="absolute! inset-0 -z-1" /> : <span className={`${place} bg-well`} />;
  return (
    <span data-grows className={`${place} overflow-hidden bg-sunken`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={small} alt="" decoding="sync" onLoad={() => {}} className="absolute inset-0 size-full object-cover" />
      {stand ? <Picture src={src} stand={stand} eager loaded={grown} className="absolute! inset-0 bg-transparent!" /> : null}
    </span>
  );
}
