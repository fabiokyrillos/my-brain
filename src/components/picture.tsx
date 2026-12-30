"use client";

import { useEffect, useState } from "react";
import { Stand, type StandIn } from "./stand";

/**
 * A picture of a list, or the hero of a page, in a box that has its size before anything loads (`className`: a width and
 * a height, or an aspect ratio, and the corners). Without an address, or when the file does not come, its stand-in takes
 * the same box. `src` is a thumbnail everywhere but in a hero. `eager`:
 * it is in the first screen. Its name is always in words beside it, so `alt` is empty. `settled`: told when it is there, or its stand-in is.
 */
export function Picture({ src, stand, className, eager = false, settled }: { src: string | null; stand: StandIn; className: string; eager?: boolean; settled?: () => void }) {
  const [failed, setFailed] = useState<string | null>(null);
  const stands = !src || src === failed;
  useEffect(() => {
    if (stands) settled?.();
  }, [stands, settled]);
  return (
    <span className={`relative block overflow-hidden bg-sunken ${className}`}>
      {!stands ? (
        // Not next/image: its optimizer would keep a public copy of a private photo.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          // One that failed before this script ran said it to nobody.
          ref={(img) => {
            if (img?.complete && img.naturalWidth === 0) setFailed(src);
          }}
          src={src}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(src)}
          onLoad={settled}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <Stand of={stand} />
      )}
    </span>
  );
}
