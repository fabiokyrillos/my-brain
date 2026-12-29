"use client";

import { useTransition } from "react";
import { button } from "@/components/button";
import { putPhotosOff } from "./tip-actions";

/** "Agora não": the card of the cities with no photo goes away on this device, until they are more than these. */
export function PhotosOff({ cities }: { cities: number }) {
  const [busy, start] = useTransition();
  return (
    <button type="button" aria-disabled={busy} onClick={() => !busy && start(() => putPhotosOff(cities).catch(() => {}))} className={button.tonal}>
      Agora não
    </button>
  );
}
