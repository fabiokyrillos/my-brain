"use client";

import { useEffect, useState } from "react";
import { Stand, type StandIn } from "./stand";

/** How many dots wide a picture has to be to fill its box, cut as it is there. */
const covers = (img: HTMLImageElement) => Math.max(img.clientWidth, (img.clientHeight * img.naturalWidth) / img.naturalHeight) * window.devicePixelRatio;

/**
 * A picture of a list, or the hero of a page, in a box that has its size before anything loads (`className`: a width and
 * a height, or an aspect ratio, and the corners). Without an address, or when the file does not come, its stand-in takes
 * the same box. `src` is a thumbnail everywhere but in a hero. `eager`:
 * it is in the first screen. `large`: the same photo in its full size, which takes the place of `src` where that would blur:
 * on a screen of more than one dot for each pixel, or in a box that the small copy does not fill. Its name is always in words beside it, so `alt` is empty. `settled`: told when it is there, or its stand-in is.
 */
export function Picture({ src, stand, large, className, eager = false, settled }: { src: string | null; large?: string | null; stand: StandIn; className: string; eager?: boolean; settled?: () => void }) {
  const [failed, setFailed] = useState<string | null>(null);
  /** Which of the two is shown, once the browser had a reason to choose: null, and the screen says. */
  const [only, setOnly] = useState<"small" | "large" | null>(null);
  const [main, better] = large && only === "large" ? [large, undefined] : [src, large && !only ? `${src} 1x, ${large} 2x` : undefined];
  const fell = (img: HTMLImageElement) => (large && img.currentSrc === large ? setOnly("small") : setFailed(src));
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
            if (img?.complete && img.naturalWidth === 0) fell(img);
          }}
          src={main!}
          srcSet={better}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={(e) => fell(e.currentTarget)}
          onLoad={(e) => {
            const img = e.currentTarget;
            if (large && !only && img.currentSrc === src && covers(img) > img.naturalWidth * 1.05) setOnly("large");
            settled?.();
          }}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <Stand of={stand} />
      )}
    </span>
  );
}
