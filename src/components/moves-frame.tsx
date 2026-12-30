"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { grow, hasPressed, turn, watchMoves } from "./moves";
import { Picture } from "./picture";
import { reached } from "./pressed-area";
import { ScenePlace } from "./scene-place";
import { turned } from "./scene";
import { placed, watchSecondPress } from "./second-press";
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
  useEffect(watchSecondPress, []);
  useLayoutEffect(() => {
    if (at.current !== address) {
      turn(at.current, address);
      const path = address.split("?")[0];
      turned(path);
      reached(path);
      placed(at.current, address);
    }
    at.current = address;
  }, [address]);
  // A page is laid out by the room it has, which the panel of the conversation takes from it: `wide:`, `narrow:`.
  return (
    <div className="@container/page">
      <ScenePlace />
      {children}
    </div>
  );
}

const place = "absolute inset-0 -z-1 desk:rounded-panel";
/**
 * The photo of a head. The one that was pressed to come here stands under it, stretched, from the press on (`grow` puts it
 * there), and the large one, or its stand-in, fades in over it. `stand`: null while the page is on its way, which has none yet.
 */
export function HeadPicture({ src, stand }: { src: string | null; stand: StandIn | null }) {
  const box = useRef<HTMLSpanElement>(null);
  const address = useAddress();
  const [grows] = useState(() => hasPressed(address));
  const [there, setThere] = useState(false);
  const settled = useCallback(() => setThere(true), []);
  const isPage = stand !== null;
  useLayoutEffect(() => {
    if (grows) grow(box.current, isPage);
  }, [grows, isPage]);
  if (!grows) {
    return stand ? (
      <span data-photo className={place}>
        <Picture src={src} stand={stand} eager className="absolute! inset-0 desk:rounded-panel" />
      </span>
    ) : null;
  }
  return (
    <span ref={box} data-grows className={`${place} overflow-hidden bg-sunken`}>
      {stand ? <Picture src={src} stand={stand} eager settled={settled} className={`absolute! inset-0 transition-opacity duration-fast ${there ? "" : "opacity-0"}`} /> : null}
    </span>
  );
}
