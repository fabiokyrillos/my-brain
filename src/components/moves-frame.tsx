"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { grow, grown, smallOf, turn, watchMoves } from "./moves";
import { Picture } from "./picture";
import type { StandIn } from "./stand";

const useAddress = () => {
  const [path, query] = [usePathname(), useSearchParams().toString()];
  return query ? `${path}?${query}` : path;
};

/** Where the pages stand. It tells `moves.ts` of each address; the page tells it when it is there (`Frame`). */
export function Moves({ children }: { children: React.ReactNode }) {
  const address = useAddress();
  const at = useRef(address);
  useEffect(watchMoves, []);
  useLayoutEffect(() => {
    if (at.current !== address) turn(at.current, address);
    at.current = address;
  }, [address]);
  // A page is laid out by the room it has, which the panel of the conversation takes from it: `wide:`, `narrow:`.
  return <div className="@container/page">{children}</div>;
}

const place = "absolute inset-0 -z-1 desk:rounded-panel";
/** The photo of a head: the one that was pressed to come here stands under it, stretched, until it is there. `stand`: null while the page is on its way, which has none yet. */
export function HeadPicture({ src, stand }: { src: string | null; stand: StandIn | null }) {
  const box = useRef<HTMLSpanElement>(null);
  const pressed = smallOf(useAddress());
  const small = stand && src ? pressed : null;
  useLayoutEffect(() => {
    if (small) grow(box.current);
  }, [small]);
  if (!stand) return null;
  return small ? (
    <span ref={box} data-grows className={`${place} overflow-hidden bg-sunken`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={small} alt="" decoding="sync" className="absolute inset-0 size-full object-cover" />
      <Picture src={src} stand={stand} eager loaded={grown} className="absolute! inset-0 bg-transparent!" />
    </span>
  ) : (
    <span data-photo className={place}>
      <Picture src={src} stand={stand} eager className="absolute! inset-0 desk:rounded-panel" />
    </span>
  );
}
