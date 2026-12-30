"use client";

import { useEffect, useRef } from "react";
import { SCENES } from "@/lib/scenes";
import { watchScenes } from "./scene";

/** Where the scene of an area stands while its page is on its way (`scene.ts`), over the pages and under their tops; it is empty but then. */
export function ScenePlace() {
  const place = useRef<HTMLDivElement>(null);
  const voice = useRef<HTMLParagraphElement>(null);
  useEffect(() => (place.current && voice.current ? watchScenes(place.current, voice.current) : undefined), []);
  if (!SCENES) return null;
  return (
    <>
      <div ref={place} aria-hidden data-scene-place className="sticky top-0 z-picked h-0" />
      <p ref={voice} role="status" className="sr-only" />
    </>
  );
}
